import type {
  AdminStats,
  AuditLogEntry,
  DbHealthResponse,
  DeletedResponse,
  DifficultyWord,
  DifficultyWordInput,
  Equipment,
  EquipmentInput,
  Exercise,
  ExerciseSearchParams,
  ExerciseSearchResult,
  FeedbackCreate,
  FeedbackResult,
  FormDataResponse,
  GenerateWorkoutRequest,
  HealthResponse,
  Injury,
  InjuryInput,
  MessageResponse,
  PageParams,
  ProfileUpdate,
  RegisterPayload,
  ReplacementResponse,
  ReplaceWorkoutItemRequest,
  SystemSettings,
  SystemSettingsInput,
  Token,
  User,
  UserRoleUpdate,
  WorkoutDetails,
  WorkoutHistoryEntry,
  WorkoutResponse,
  WorkoutStats,
} from "./types";

export const DEFAULT_API_URL = "http://localhost:8000";

export class ApiError extends Error {
  readonly status: number;
  readonly detail: unknown;

  constructor(status: number, detail: unknown, fallbackMessage?: string) {
    super(formatApiError(detail, fallbackMessage ?? `Ошибка запроса (${status})`));
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

export function formatApiError(detail: unknown, fallback: string): string {
  if (typeof detail === "string" && detail.trim().length > 0) {
    return detail;
  }
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (item && typeof item === "object" && "msg" in item) {
          return String((item as { msg: unknown }).msg);
        }
        return typeof item === "string" ? item : "";
      })
      .filter(Boolean);
    if (messages.length > 0) {
      return messages.join("; ");
    }
  }
  if (detail && typeof detail === "object" && "message" in detail) {
    return String((detail as { message: unknown }).message);
  }
  return fallback;
}

export function getApiBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim() || DEFAULT_API_URL;
  return raw.replace(/\/+$/, "");
}

export function parseContentRange(header: string | null): number | null {
  if (!header) {
    return null;
  }
  const match = header.match(/\/(\d+)\s*$/);
  if (!match) {
    return null;
  }
  const total = Number(match[1]);
  return Number.isFinite(total) ? total : null;
}

export function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) {
      continue;
    }
    const text = String(value).trim();
    if (text.length === 0) {
      continue;
    }
    search.set(key, text);
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  token?: string | null;
  json?: unknown;
  form?: URLSearchParams;
  signal?: AbortSignal;
}

async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: T; response: Response }> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  let body: BodyInit | undefined;
  if (options.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.json);
  } else if (options.form) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = options.form.toString();
  }

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method: options.method ?? "GET",
      headers,
      body,
      signal: options.signal,
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    if (error instanceof Error && error.name === "AbortError") {
      throw error;
    }
    throw new ApiError(0, undefined, "Не удалось подключиться к серверу. Проверьте соединение.");
  }

  let payload: unknown = undefined;
  const text = await response.text();
  if (text.length > 0) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    const detail =
      payload && typeof payload === "object" && "detail" in payload
        ? (payload as { detail: unknown }).detail
        : payload;
    throw new ApiError(response.status, detail, `Ошибка запроса (${response.status})`);
  }

  return { data: payload as T, response };
}

export const api = {
  // System
  async health(): Promise<HealthResponse> {
    const { data } = await request<HealthResponse>("/health");
    return data;
  },

  async healthDb(): Promise<DbHealthResponse> {
    const { data } = await request<DbHealthResponse>("/health/db");
    return data;
  },

  // Auth
  async register(payload: RegisterPayload): Promise<User> {
    const { data } = await request<User>("/api/users/register", {
      method: "POST",
      json: payload,
    });
    return data;
  },

  async login(email: string, password: string): Promise<Token> {
    const form = new URLSearchParams();
    form.set("username", email);
    form.set("password", password);
    const { data } = await request<Token>("/api/users/login", {
      method: "POST",
      form,
    });
    return data;
  },

  async me(token: string, signal?: AbortSignal): Promise<User> {
    const { data } = await request<User>("/api/users/me", { token, signal });
    return data;
  },

  async updateProfile(payload: ProfileUpdate, token: string): Promise<User> {
    const { data } = await request<User>("/api/users/me/profile", {
      method: "PUT",
      token,
      json: payload,
    });
    return data;
  },

  async requestPasswordReset(email: string): Promise<MessageResponse> {
    const { data } = await request<MessageResponse>("/api/users/password-reset", {
      method: "POST",
      json: { email },
    });
    return data;
  },

  async confirmPasswordReset(token: string, newPassword: string): Promise<MessageResponse> {
    const { data } = await request<MessageResponse>("/api/users/password-reset/confirm", {
      method: "POST",
      json: { token, new_password: newPassword },
    });
    return data;
  },

  // Workouts
  async getFormData(signal?: AbortSignal): Promise<FormDataResponse> {
    const { data } = await request<FormDataResponse>("/api/workouts/form-data", { signal });
    return data;
  },

  async generateWorkout(payload: GenerateWorkoutRequest, token: string): Promise<WorkoutResponse> {
    const { data } = await request<WorkoutResponse>("/api/workouts/generate", {
      method: "POST",
      token,
      json: payload,
    });
    return data;
  },

  async submitFeedback(payload: FeedbackCreate, token: string): Promise<FeedbackResult> {
    const { data } = await request<FeedbackResult>("/api/workouts/feedback", {
      method: "POST",
      token,
      json: payload,
    });
    return data;
  },

  async replaceWorkoutItem(
    workoutItemId: number,
    payload: ReplaceWorkoutItemRequest,
    token: string,
  ): Promise<ReplacementResponse> {
    const { data } = await request<ReplacementResponse>(
      `/api/workouts/items/${workoutItemId}/replace`,
      {
        method: "POST",
        token,
        json: payload,
      },
    );
    return data;
  },

  async getWorkoutHistory(params: PageParams, token: string, signal?: AbortSignal) {
    const query = buildQuery({ skip: params.skip, limit: params.limit });
    const { data, response } = await request<WorkoutHistoryEntry[]>(
      `/api/workouts/history${query}`,
      { token, signal },
    );
    return { items: data, contentRange: response.headers.get("Content-Range") };
  },

  async getWorkoutStats(periodDays: number, token: string, signal?: AbortSignal): Promise<WorkoutStats> {
    const query = buildQuery({ period_days: periodDays });
    const { data } = await request<WorkoutStats>(`/api/workouts/stats${query}`, { token, signal });
    return data;
  },

  async getWorkout(workoutId: number, token: string, signal?: AbortSignal): Promise<WorkoutDetails> {
    const { data } = await request<WorkoutDetails>(`/api/workouts/${workoutId}`, { token, signal });
    return data;
  },

  // Catalog
  async searchExercises(
    params: ExerciseSearchParams,
    options: { token?: string | null; signal?: AbortSignal } = {},
  ): Promise<ExerciseSearchResult> {
    const query = buildQuery({
      q: params.q,
      body_part: params.body_part,
      equipment: params.equipment,
      level: params.level,
      type: params.type,
      sort: params.sort,
      skip: params.skip,
      limit: params.limit,
    });
    const { data, response } = await request<Exercise[]>(`/api/exercises${query}`, {
      token: options.token,
      signal: options.signal,
    });
    const contentRange = response.headers.get("Content-Range");
    return {
      items: data,
      total: parseContentRange(contentRange),
      contentRange,
    };
  },

  async getExercise(exerciseId: number, signal?: AbortSignal): Promise<Exercise> {
    const { data } = await request<Exercise>(`/api/exercises/${exerciseId}`, { signal });
    return data;
  },

  // Admin: difficulty words
  async listDifficultyWords(params: PageParams, token: string) {
    const query = buildQuery({ skip: params.skip, limit: params.limit });
    const { data, response } = await request<DifficultyWord[]>(
      `/api/admin/difficulty-words${query}`,
      { token },
    );
    return { items: data, contentRange: response.headers.get("Content-Range") };
  },

  async getDifficultyWord(wordId: number, token: string): Promise<DifficultyWord> {
    const { data } = await request<DifficultyWord>(`/api/admin/difficulty-words/${wordId}`, {
      token,
    });
    return data;
  },

  async createDifficultyWord(payload: DifficultyWordInput, token: string): Promise<DifficultyWord> {
    const { data } = await request<DifficultyWord>("/api/admin/difficulty-words", {
      method: "POST",
      token,
      json: payload,
    });
    return data;
  },

  async updateDifficultyWord(
    wordId: number,
    payload: DifficultyWordInput,
    token: string,
  ): Promise<DifficultyWord> {
    const { data } = await request<DifficultyWord>(`/api/admin/difficulty-words/${wordId}`, {
      method: "PUT",
      token,
      json: payload,
    });
    return data;
  },

  async deleteDifficultyWord(wordId: number, token: string): Promise<DeletedResponse> {
    const { data } = await request<DeletedResponse>(`/api/admin/difficulty-words/${wordId}`, {
      method: "DELETE",
      token,
    });
    return data;
  },

  // Admin: injuries
  async listInjuries(params: PageParams, token: string) {
    const query = buildQuery({ skip: params.skip, limit: params.limit });
    const { data, response } = await request<Injury[]>(`/api/admin/injuries${query}`, { token });
    return { items: data, contentRange: response.headers.get("Content-Range") };
  },

  async getInjury(injuryId: number, token: string): Promise<Injury> {
    const { data } = await request<Injury>(`/api/admin/injuries/${injuryId}`, { token });
    return data;
  },

  async createInjury(payload: InjuryInput, token: string): Promise<Injury> {
    const { data } = await request<Injury>("/api/admin/injuries", {
      method: "POST",
      token,
      json: payload,
    });
    return data;
  },

  async updateInjury(injuryId: number, payload: InjuryInput, token: string): Promise<Injury> {
    const { data } = await request<Injury>(`/api/admin/injuries/${injuryId}`, {
      method: "PUT",
      token,
      json: payload,
    });
    return data;
  },

  async deleteInjury(injuryId: number, token: string): Promise<DeletedResponse> {
    const { data } = await request<DeletedResponse>(`/api/admin/injuries/${injuryId}`, {
      method: "DELETE",
      token,
    });
    return data;
  },

  // Admin: equipment
  async listEquipment(params: PageParams, token: string) {
    const query = buildQuery({ skip: params.skip, limit: params.limit });
    const { data, response } = await request<Equipment[]>(`/api/admin/equipment${query}`, {
      token,
    });
    return { items: data, contentRange: response.headers.get("Content-Range") };
  },

  async getEquipment(equipmentId: number, token: string): Promise<Equipment> {
    const { data } = await request<Equipment>(`/api/admin/equipment/${equipmentId}`, { token });
    return data;
  },

  async createEquipment(payload: EquipmentInput, token: string): Promise<Equipment> {
    const { data } = await request<Equipment>("/api/admin/equipment", {
      method: "POST",
      token,
      json: payload,
    });
    return data;
  },

  async updateEquipment(
    equipmentId: number,
    payload: EquipmentInput,
    token: string,
  ): Promise<Equipment> {
    const { data } = await request<Equipment>(`/api/admin/equipment/${equipmentId}`, {
      method: "PUT",
      token,
      json: payload,
    });
    return data;
  },

  async deleteEquipment(equipmentId: number, token: string): Promise<DeletedResponse> {
    const { data } = await request<DeletedResponse>(`/api/admin/equipment/${equipmentId}`, {
      method: "DELETE",
      token,
    });
    return data;
  },

  // Admin: settings
  async listSettings(params: PageParams, token: string) {
    const query = buildQuery({ skip: params.skip, limit: params.limit });
    const { data, response } = await request<SystemSettings[]>(`/api/admin/settings${query}`, {
      token,
    });
    return { items: data, contentRange: response.headers.get("Content-Range") };
  },

  async getSettings(settingId: number, token: string): Promise<SystemSettings> {
    const { data } = await request<SystemSettings>(`/api/admin/settings/${settingId}`, { token });
    return data;
  },

  async createSettings(payload: SystemSettingsInput, token: string): Promise<SystemSettings> {
    const { data } = await request<SystemSettings>("/api/admin/settings", {
      method: "POST",
      token,
      json: payload,
    });
    return data;
  },

  async updateSettings(
    settingId: number,
    payload: SystemSettingsInput,
    token: string,
  ): Promise<SystemSettings> {
    const { data } = await request<SystemSettings>(`/api/admin/settings/${settingId}`, {
      method: "PUT",
      token,
      json: payload,
    });
    return data;
  },

  async deleteSettings(settingId: number, token: string): Promise<DeletedResponse> {
    const { data } = await request<DeletedResponse>(`/api/admin/settings/${settingId}`, {
      method: "DELETE",
      token,
    });
    return data;
  },

  // Admin: users
  async listUsers(params: PageParams, token: string) {
    const query = buildQuery({ skip: params.skip, limit: params.limit });
    const { data, response } = await request<User[]>(`/api/admin/users${query}`, { token });
    return { items: data, contentRange: response.headers.get("Content-Range") };
  },

  async getUser(userId: number, token: string): Promise<User> {
    const { data } = await request<User>(`/api/admin/users/${userId}`, { token });
    return data;
  },

  async updateUserRole(userId: number, payload: UserRoleUpdate, token: string): Promise<User> {
    const { data } = await request<User>(`/api/admin/users/${userId}`, {
      method: "PUT",
      token,
      json: payload,
    });
    return data;
  },

  // Admin: exercises, audit, stats
  async listAdminExercises(params: PageParams, token: string) {
    const query = buildQuery({ skip: params.skip, limit: params.limit });
    const { data, response } = await request<Exercise[]>(`/api/admin/exercises${query}`, { token });
    return { items: data, contentRange: response.headers.get("Content-Range") };
  },

  async getAdminExercise(exerciseId: number, token: string): Promise<Exercise> {
    const { data } = await request<Exercise>(`/api/admin/exercises/${exerciseId}`, { token });
    return data;
  },

  async listAuditLog(
    params: PageParams & { action?: string; user_id?: number; status?: string },
    token: string,
  ) {
    const query = buildQuery({
      skip: params.skip,
      limit: params.limit,
      action: params.action,
      user_id: params.user_id,
      status: params.status,
    });
    const { data, response } = await request<AuditLogEntry[]>(`/api/admin/audit-log${query}`, {
      token,
    });
    return { items: data, contentRange: response.headers.get("Content-Range") };
  },

  async getAdminStats(token: string): Promise<AdminStats> {
    const { data } = await request<AdminStats>("/api/admin/stats", { token });
    return data;
  },
};
