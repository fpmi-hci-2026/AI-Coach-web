import { APIRequestContext, APIResponse, request } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD, API_URL } from "./env";
import {
  DEFAULT_GENERATE_PAYLOAD,
  GeneratePayload,
  TEST_PASSWORD,
  uniqueEmail,
  uniqueName,
} from "./data";

export interface TestUser {
  id: number;
  name: string;
  email: string;
  password: string;
  token: string;
}

export interface ExerciseOut {
  id: number;
  title: string;
  desc?: string | null;
  body_part: string;
  equipment: string;
  level: "Beginner" | "Intermediate" | "Expert";
  type: string;
  is_compound: number;
  features?: Record<string, number | string>;
}

export interface WorkoutExerciseOut {
  id: number;
  workout_item_id: number;
  title: string;
  desc?: string | null;
  body_part: string;
  equipment: string;
  level: string;
  type: string;
  slot_type: string;
  xai: string;
  safety_verified: boolean;
}

export interface WorkoutResponseOut {
  workout_id: number;
  error: boolean;
  message: string | null;
  plan: WorkoutExerciseOut[];
  cooldown: WorkoutExerciseOut[];
  safety: {
    applied_injuries: string[];
    blocked_flags: string[];
    excluded_count: number;
    safety_guarantee: string;
  };
}

export interface WorkoutItemOut {
  workout_item_id: number;
  order: number;
  slot_type: string;
  is_skipped: boolean;
  rating: number | null;
  xai: string;
  exercise: ExerciseOut;
}

export interface WorkoutDetailsOut {
  id: number;
  date: string;
  plan_data: Record<string, unknown>;
  safety: WorkoutResponseOut["safety"];
  items: WorkoutItemOut[];
}

export interface HistoryEntryOut {
  id: number;
  date: string;
  duration?: number;
  muscles?: string[];
  level?: string;
  exercises_count: number;
  exercises: Array<{
    workout_item_id: number;
    exercise_id: number;
    title: string;
    rating: number | null;
    skipped: boolean;
  }>;
}

export interface StatsOut {
  period_days: number;
  total_workouts: number;
  total_minutes: number;
  avg_rating: number | null;
  by_muscle?: Record<string, number>;
  skipped_count?: number;
  replaced_count?: number;
  feedback_count?: number;
}

export interface PageResult<T> {
  status: number;
  items: T[];
  contentRange: string | null;
  total: number | null;
  headers: Record<string, string>;
}

export function parseTotal(contentRange: string | null): number | null {
  if (!contentRange) {
    return null;
  }
  const match = contentRange.match(/\/(\d+)\s*$/);
  return match ? Number(match[1]) : null;
}

const adminTokenPromises = new Map<string, Promise<string>>();

export class ApiClient {
  constructor(private readonly ctx: APIRequestContext) {}

  static async create(apiUrl: string = API_URL): Promise<ApiClient> {
    const ctx = await request.newContext({
      baseURL: apiUrl,
      extraHTTPHeaders: { Accept: "application/json" },
    });
    return new ApiClient(ctx);
  }

  async dispose(): Promise<void> {
    await this.ctx.dispose();
  }

  private auth(token?: string): Record<string, string> {
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  get(path: string, token?: string, params?: Record<string, string | number | boolean>): Promise<APIResponse> {
    return this.ctx.get(path, { headers: this.auth(token), params });
  }

  post(path: string, token?: string, data?: unknown): Promise<APIResponse> {
    return this.ctx.post(path, { headers: this.auth(token), data: data ?? {} });
  }

  postForm(path: string, form: Record<string, string>, token?: string): Promise<APIResponse> {
    return this.ctx.post(path, { headers: this.auth(token), form });
  }

  put(path: string, token?: string, data?: unknown): Promise<APIResponse> {
    return this.ctx.put(path, { headers: this.auth(token), data: data ?? {} });
  }

  delete(path: string, token?: string): Promise<APIResponse> {
    return this.ctx.delete(path, { headers: this.auth(token) });
  }

  // ---------- Auth ----------

  async login(email: string, password: string): Promise<string> {
    const response = await this.postForm("/api/users/login", { username: email, password });
    if (response.status() !== 200) {
      throw new Error(`Login failed for ${email}: ${response.status()} ${await response.text()}`);
    }
    const body = (await response.json()) as { access_token: string; token_type: string };
    return body.access_token;
  }

  /** Создаёт уникального пользователя через API и возвращает его токен (гибридная подготовка данных). */
  async registerUser(prefix = "e2e"): Promise<TestUser> {
    const name = uniqueName(prefix);
    const email = uniqueEmail(prefix);
    const password = TEST_PASSWORD;
    const response = await this.post("/api/users/register", undefined, { name, email, password });
    if (response.status() !== 201) {
      throw new Error(`Register failed: ${response.status()} ${await response.text()}`);
    }
    const created = (await response.json()) as { id: number };
    const token = await this.login(email, password);
    return { id: created.id, name, email, password, token };
  }

  /** Токен seed-администратора (кэшируется на процесс воркера). */
  async adminToken(): Promise<string> {
    const cached = adminTokenPromises.get(API_URL);
    if (cached) {
      return cached;
    }
    const promise = this.login(ADMIN_EMAIL, ADMIN_PASSWORD).catch((error: unknown) => {
      adminTokenPromises.delete(API_URL);
      throw error;
    });
    adminTokenPromises.set(API_URL, promise);
    return promise;
  }

  async me(token: string): Promise<Record<string, unknown>> {
    const response = await this.get("/api/users/me", token);
    if (response.status() !== 200) {
      throw new Error(`GET /me failed: ${response.status()} ${await response.text()}`);
    }
    return (await response.json()) as Record<string, unknown>;
  }

  async updateProfile(
    token: string,
    payload: { level?: string | null; equipment?: string[] | null; injuries?: string[] | null },
  ): Promise<Record<string, unknown>> {
    const response = await this.put("/api/users/me/profile", token, payload);
    if (response.status() !== 200) {
      throw new Error(`PUT profile failed: ${response.status()} ${await response.text()}`);
    }
    return (await response.json()) as Record<string, unknown>;
  }

  // ---------- Catalog ----------

  async exercises(token: string | undefined, params: Record<string, string | number>): Promise<PageResult<ExerciseOut>> {
    const response = await this.get("/api/exercises", token, params);
    const items = (await response.json()) as ExerciseOut[];
    const contentRange = response.headers()["content-range"] ?? null;
    return {
      status: response.status(),
      items,
      contentRange,
      total: parseTotal(contentRange),
      headers: response.headers(),
    };
  }

  async formData(): Promise<Record<string, string[]>> {
    const response = await this.get("/api/workouts/form-data");
    return (await response.json()) as Record<string, string[]>;
  }

  // ---------- Workouts ----------

  async generate(token: string, payload: GeneratePayload = DEFAULT_GENERATE_PAYLOAD): Promise<WorkoutResponseOut> {
    const response = await this.post("/api/workouts/generate", token, payload);
    if (response.status() !== 200) {
      throw new Error(`Generate failed: ${response.status()} ${await response.text()}`);
    }
    return (await response.json()) as WorkoutResponseOut;
  }

  async getWorkout(token: string, workoutId: number): Promise<WorkoutDetailsOut> {
    const response = await this.get(`/api/workouts/${workoutId}`, token);
    if (response.status() !== 200) {
      throw new Error(`GET workout failed: ${response.status()} ${await response.text()}`);
    }
    return (await response.json()) as WorkoutDetailsOut;
  }

  async history(
    token: string,
    options: { skip?: number; limit?: number } = {},
  ): Promise<PageResult<HistoryEntryOut>> {
    const skip = options.skip ?? 0;
    const limit = options.limit ?? 10;
    const response = await this.get("/api/workouts/history", token, { skip, limit });
    const items = (await response.json()) as HistoryEntryOut[];
    const contentRange = response.headers()["content-range"] ?? null;
    return {
      status: response.status(),
      items,
      contentRange,
      total: parseTotal(contentRange),
      headers: response.headers(),
    };
  }

  async stats(token: string, periodDays = 30): Promise<StatsOut> {
    const response = await this.get("/api/workouts/stats", token, { period_days: periodDays });
    if (response.status() !== 200) {
      throw new Error(`GET stats failed: ${response.status()} ${await response.text()}`);
    }
    return (await response.json()) as StatsOut;
  }

  async feedback(token: string, workoutItemId: number, rating: number): Promise<APIResponse> {
    return this.post("/api/workouts/feedback", token, { workout_item_id: workoutItemId, rating });
  }

  async replace(token: string, workoutItemId: number, body: Record<string, unknown> = {}): Promise<APIResponse> {
    return this.post(`/api/workouts/items/${workoutItemId}/replace`, token, body);
  }

  /**
   * Готовит тренировку, в которой гарантированно есть элемент с безопасной заменой.
   * Возвращает workoutId, itemId и исходное название упражнения.
   */
  async prepareReplaceableWorkout(
    token: string,
    payload: GeneratePayload = DEFAULT_GENERATE_PAYLOAD,
  ): Promise<{ workout: WorkoutResponseOut; item: WorkoutItemOut; workoutId: number }> {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const workout = await this.generate(token, payload);
      const details = await this.getWorkout(token, workout.workout_id);
      for (const item of details.items) {
        // Проверяем кандидатов через отдельную тренировку нельзя (замена мутирует элемент),
        // поэтому пробуем заменять по одному и ищем успешную; при 409 идём к следующему.
        const probe = await this.replace(token, item.workout_item_id);
        if (probe.status() === 200) {
          const body = (await probe.json()) as { previous_exercise: WorkoutExerciseOut };
          return {
            workout,
            item: { ...item, exercise: { ...item.exercise, title: body.previous_exercise.title } },
            workoutId: workout.workout_id,
          };
        }
      }
    }
    throw new Error("Не удалось подготовить тренировку с заменяемым упражнением");
  }

  // ---------- Admin: injuries ----------

  async adminListInjuries(token: string, skip = 0, limit = 100): Promise<PageResult<Record<string, unknown>>> {
    return this.pageResult(await this.get("/api/admin/injuries", token, { skip, limit }));
  }

  async adminCreateInjury(token: string, data: { name: string; word: string }): Promise<APIResponse> {
    return this.post("/api/admin/injuries", token, data);
  }

  async adminDeleteInjury(token: string, id: number): Promise<APIResponse> {
    return this.delete(`/api/admin/injuries/${id}`, token);
  }

  // ---------- Admin: equipment ----------

  async adminListEquipment(token: string, skip = 0, limit = 100): Promise<PageResult<Record<string, unknown>>> {
    return this.pageResult(await this.get("/api/admin/equipment", token, { skip, limit }));
  }

  async adminCreateEquipment(token: string, data: { name: string; word: string }): Promise<APIResponse> {
    return this.post("/api/admin/equipment", token, data);
  }

  async adminDeleteEquipment(token: string, id: number): Promise<APIResponse> {
    return this.delete(`/api/admin/equipment/${id}`, token);
  }

  // ---------- Admin: difficulty words ----------

  async adminListWords(token: string, skip = 0, limit = 100): Promise<PageResult<Record<string, unknown>>> {
    return this.pageResult(await this.get("/api/admin/difficulty-words", token, { skip, limit }));
  }

  async adminCreateWord(token: string, data: { word: string; difficulty_mod: number }): Promise<APIResponse> {
    return this.post("/api/admin/difficulty-words", token, data);
  }

  async adminDeleteWord(token: string, id: number): Promise<APIResponse> {
    return this.delete(`/api/admin/difficulty-words/${id}`, token);
  }

  // ---------- Admin: settings ----------

  async adminListSettings(token: string): Promise<PageResult<Record<string, unknown>>> {
    return this.pageResult(await this.get("/api/admin/settings", token, { skip: 0, limit: 100 }));
  }

  async adminCreateSetting(token: string, data: Record<string, unknown>): Promise<APIResponse> {
    return this.post("/api/admin/settings", token, data);
  }

  async adminUpdateSetting(token: string, id: number, data: Record<string, unknown>): Promise<APIResponse> {
    return this.put(`/api/admin/settings/${id}`, token, data);
  }

  async adminDeleteSetting(token: string, id: number): Promise<APIResponse> {
    return this.delete(`/api/admin/settings/${id}`, token);
  }

  // ---------- Admin: users / exercises / audit / stats ----------

  async adminListUsers(token: string, skip = 0, limit = 10): Promise<PageResult<Record<string, unknown>>> {
    return this.pageResult(await this.get("/api/admin/users", token, { skip, limit }));
  }

  async adminUpdateUserRole(token: string, userId: number, role: string): Promise<APIResponse> {
    return this.put(`/api/admin/users/${userId}`, token, { role });
  }

  async adminListExercises(token: string, skip = 0, limit = 10): Promise<PageResult<ExerciseOut>> {
    const response = await this.get("/api/admin/exercises", token, { skip, limit });
    const items = (await response.json()) as ExerciseOut[];
    const contentRange = response.headers()["content-range"] ?? null;
    return {
      status: response.status(),
      items,
      contentRange,
      total: parseTotal(contentRange),
      headers: response.headers(),
    };
  }

  async adminAudit(token: string, params: Record<string, string | number> = {}): Promise<PageResult<Record<string, unknown>>> {
    return this.pageResult(await this.get("/api/admin/audit-log", token, { skip: 0, limit: 10, ...params }));
  }

  async adminStats(token: string): Promise<APIResponse> {
    return this.get("/api/admin/stats", token);
  }

  private async pageResult<T = Record<string, unknown>>(response: APIResponse): Promise<PageResult<T>> {
    const items = (await response.json()) as T[];
    const contentRange = response.headers()["content-range"] ?? null;
    return {
      status: response.status(),
      items: Array.isArray(items) ? items : [],
      contentRange,
      total: parseTotal(contentRange),
      headers: response.headers(),
    };
  }
}
