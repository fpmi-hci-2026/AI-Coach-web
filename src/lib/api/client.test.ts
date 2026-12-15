import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  api,
  buildQuery,
  formatApiError,
  getApiBaseUrl,
  parseContentRange,
} from "./client";

function mockResponse(
  body: unknown,
  init: { status?: number; headers?: Record<string, string> } = {},
): Response {
  const status = init.status ?? 200;
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(init.headers ?? {}),
    text: async () =>
      body === undefined ? "" : typeof body === "string" ? body : JSON.stringify(body),
  } as Response;
}

describe("вспомогательные функции API-клиента", () => {
  const originalUrl = process.env.NEXT_PUBLIC_API_URL;

  afterEach(() => {
    if (originalUrl === undefined) {
      delete process.env.NEXT_PUBLIC_API_URL;
    } else {
      process.env.NEXT_PUBLIC_API_URL = originalUrl;
    }
  });

  it("getApiBaseUrl использует значение по умолчанию и убирает слэш в конце", () => {
    delete process.env.NEXT_PUBLIC_API_URL;
    expect(getApiBaseUrl()).toBe("http://localhost:8000");
    process.env.NEXT_PUBLIC_API_URL = "https://api.example.com///";
    expect(getApiBaseUrl()).toBe("https://api.example.com");
    process.env.NEXT_PUBLIC_API_URL = "  ";
    expect(getApiBaseUrl()).toBe("http://localhost:8000");
  });

  it("parseContentRange извлекает общее количество записей", () => {
    expect(parseContentRange("exercises 0-11/2909")).toBe(2909);
    expect(parseContentRange("injuries 0-49/3")).toBe(3);
    expect(parseContentRange("exercises 0-11/0")).toBe(0);
    expect(parseContentRange(null)).toBeNull();
    expect(parseContentRange("exercises */2909")).toBe(2909);
    expect(parseContentRange("invalid")).toBeNull();
    expect(parseContentRange("exercises 0-11/abc")).toBeNull();
  });

  it("buildQuery пропускает пустые значения и формирует строку запроса", () => {
    expect(buildQuery({ q: "  присед ", skip: 0, empty: "", missing: undefined, nil: null })).toBe(
      "?q=%D0%BF%D1%80%D0%B8%D1%81%D0%B5%D0%B4&skip=0",
    );
    expect(buildQuery({ q: "" })).toBe("");
  });

  it("formatApiError обрабатывает строку, массив ошибок валидации и объект", () => {
    expect(formatApiError("Ошибка", "fallback")).toBe("Ошибка");
    expect(
      formatApiError(
        [
          { msg: "ensure this value is greater than or equal to 30" },
          { msg: "field required" },
          "строка",
          null,
        ],
        "fallback",
      ),
    ).toBe("ensure this value is greater than or equal to 30; field required; строка");
    expect(formatApiError({ message: "Объектная ошибка" }, "fallback")).toBe("Объектная ошибка");
    expect(formatApiError(undefined, "fallback")).toBe("fallback");
    expect(formatApiError([], "fallback")).toBe("fallback");
  });
});

describe("HTTP-клиент API", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_API_URL;
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("login отправляет form-urlencoded username/password", async () => {
    fetchMock.mockResolvedValue(
      mockResponse({ access_token: "jwt-token", token_type: "bearer" }),
    );
    const token = await api.login("anna@example.com", "Password123!");

    expect(token).toEqual({ access_token: "jwt-token", token_type: "bearer" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:8000/api/users/login");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe(
      "application/x-www-form-urlencoded",
    );
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
    expect(init.body).toBe("username=anna%40example.com&password=Password123%21");
  });

  it("register отправляет JSON и возвращает пользователя", async () => {
    const user = {
      id: 1,
      name: "Анна",
      email: "anna@example.com",
      role: "user",
      level: null,
    };
    fetchMock.mockResolvedValue(mockResponse(user, { status: 201 }));

    const result = await api.register({
      name: "Анна",
      email: "anna@example.com",
      password: "Password123!",
    });

    expect(result).toEqual(user);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:8000/api/users/register");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body as string)).toEqual({
      name: "Анна",
      email: "anna@example.com",
      password: "Password123!",
    });
  });

  it("me передаёт Bearer-токен и поддерживает signal", async () => {
    fetchMock.mockResolvedValue(
      mockResponse({ id: 1, name: "Анна", email: "anna@example.com", role: "user" }),
    );
    const controller = new AbortController();
    await api.me("jwt-token", controller.signal);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:8000/api/users/me");
    expect(init.method).toBe("GET");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer jwt-token");
    expect(init.signal).toBe(controller.signal);
  });

  it("преобразует ответы с ошибками в ApiError с detail", async () => {
    fetchMock.mockResolvedValueOnce(
      mockResponse({ detail: "Пользователь с таким email уже существует" }, { status: 400 }),
    );
    await expect(
      api.register({ name: "А", email: "a@b.ru", password: "Password123!" }),
    ).rejects.toMatchObject({
      status: 400,
      detail: "Пользователь с таким email уже существует",
      message: "Пользователь с таким email уже существует",
    });

    fetchMock.mockResolvedValueOnce(
      mockResponse(
        {
          detail: [
            { loc: ["body", "duration"], msg: "ensure this value is greater than or equal to 30" },
          ],
        },
        { status: 422 },
      ),
    );
    await expect(
      api.generateWorkout(
        {
          target_muscles: ["Glutes"],
          duration: 10,
          user_level_str: "Intermediate",
        },
        "jwt-token",
      ),
    ).rejects.toThrow("ensure this value is greater than or equal to 30");

    fetchMock.mockResolvedValueOnce(mockResponse("plain text error", { status: 500 }));
    await expect(api.getFormData()).rejects.toMatchObject({
      status: 500,
      detail: "plain text error",
    });

    fetchMock.mockResolvedValueOnce(mockResponse(undefined, { status: 404 }));
    await expect(api.getExercise(999)).rejects.toMatchObject({ status: 404 });
  });

  it("оборачивает сетевую ошибку в ApiError со статусом 0", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(api.getFormData()).rejects.toMatchObject({
      status: 0,
      message: "Не удалось подключиться к серверу. Проверьте соединение.",
    });
  });

  it("пробрасывает AbortError без преобразования", async () => {
    const abortError = new DOMException("Aborted", "AbortError");
    fetchMock.mockRejectedValue(abortError);
    await expect(api.getFormData()).rejects.toBe(abortError);

    const namedError = new Error("aborted");
    namedError.name = "AbortError";
    fetchMock.mockRejectedValueOnce(namedError);
    await expect(api.getFormData()).rejects.toBe(namedError);
  });

  it("ApiError форматирует сообщение по умолчанию", () => {
    const error = new ApiError(418, undefined);
    expect(error.name).toBe("ApiError");
    expect(error.message).toBe("Ошибка запроса (418)");
  });

  it("searchExercises формирует query, передаёт токен и парсит Content-Range", async () => {
    const items = [
      {
        id: 1,
        title: "Приседания",
        body_part: "Quadriceps",
        equipment: "Body Only",
        level: "Beginner",
        type: "Strength",
        is_compound: 1,
      },
    ];
    fetchMock.mockResolvedValue(
      mockResponse(items, { headers: { "Content-Range": "exercises 0-0/1" } }),
    );

    const result = await api.searchExercises(
      {
        q: "присед",
        body_part: "Quadriceps",
        equipment: "Body Only",
        level: "Beginner",
        type: "Strength",
        skip: 0,
        limit: 12,
      },
      { token: "jwt-token" },
    );

    expect(result.items).toEqual(items);
    expect(result.total).toBe(1);
    expect(result.contentRange).toBe("exercises 0-0/1");
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/api/exercises?");
    const parsed = new URL(String(url));
    expect(parsed.searchParams.get("q")).toBe("присед");
    expect(parsed.searchParams.get("body_part")).toBe("Quadriceps");
    expect(parsed.searchParams.get("equipment")).toBe("Body Only");
    expect(parsed.searchParams.get("level")).toBe("Beginner");
    expect(parsed.searchParams.get("type")).toBe("Strength");
    expect(parsed.searchParams.get("skip")).toBe("0");
    expect(parsed.searchParams.get("limit")).toBe("12");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer jwt-token");
  });

  it("searchExercises без токена и без Content-Range возвращает total=null", async () => {
    fetchMock.mockResolvedValue(mockResponse([]));
    const result = await api.searchExercises({});
    expect(result).toEqual({ items: [], total: null, contentRange: null });
    const [, init] = fetchMock.mock.calls[0];
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
    expect(init.body).toBeUndefined();
  });

  it("getExercise, reset-пароль и form-data работают по контракту", async () => {
    fetchMock
      .mockResolvedValueOnce(mockResponse({ id: 101, title: "Мост" }))
      .mockResolvedValueOnce(mockResponse({ detail: "Если аккаунт существует, письмо отправлено" }, { status: 202 }))
      .mockResolvedValueOnce(mockResponse({ detail: "Пароль обновлён" }))
      .mockResolvedValueOnce(
        mockResponse({
          muscles: ["Back"],
          equipment: ["Dumbbell", "EZ Curl Bar", "None"],
          injuries: ["Spine (Позвоночник)"],
          levels: ["Beginner", "Intermediate", "Expert"],
          types: ["Strength", "Stretching"],
        }),
      );

    await expect(api.getExercise(101)).resolves.toMatchObject({ id: 101, title: "Мост" });
    await expect(api.requestPasswordReset("anna@example.com")).resolves.toEqual({
      detail: "Если аккаунт существует, письмо отправлено",
    });
    await expect(api.confirmPasswordReset("token-1234567890", "NewPassword123!")).resolves.toEqual({
      detail: "Пароль обновлён",
    });
    await expect(api.getFormData()).resolves.toEqual({
      muscles: ["Back"],
      equipment: ["Dumbbell", "EZ Curl Bar", "None"],
      injuries: ["Spine (Позвоночник)"],
      levels: ["Beginner", "Intermediate", "Expert"],
      types: ["Strength", "Stretching"],
    });

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8000/api/exercises/101");
    expect(JSON.parse(fetchMock.mock.calls[2][1].body as string)).toEqual({
      token: "token-1234567890",
      new_password: "NewPassword123!",
    });
  });

  it("методы тренировок передают токен, тело и query-параметры", async () => {
    fetchMock
      .mockResolvedValueOnce(
        mockResponse({
          workout_id: 12,
          error: false,
          message: null,
          plan: [],
          cooldown: [],
          safety: {
            applied_injuries: [],
            blocked_flags: [],
            excluded_count: 0,
            safety_guarantee: "0% противопоказанных упражнений в плане",
          },
        }),
      )
      .mockResolvedValueOnce(
        mockResponse({
          success: true,
          workout_item_id: 501,
          rating: 8,
          is_skipped: false,
          message: "Оценка сохранена",
        }),
      )
      .mockResolvedValueOnce(
        mockResponse([{ id: 12, date: "2026-11-02T18:30:00", exercises_count: 1, exercises: [] }], {
          headers: { "Content-Range": "workouts 0-0/1" },
        }),
      )
      .mockResolvedValueOnce(
        mockResponse({ period_days: 30, total_workouts: 1, total_minutes: 45, avg_rating: 8 }),
      )
      .mockResolvedValueOnce(
        mockResponse({ id: 12, date: "2026-11-02T18:30:00", plan_data: {}, safety: {}, items: [] }),
      )
      .mockResolvedValueOnce(
        mockResponse({
          workout_item_id: 501,
          previous_exercise: { id: 101 },
          exercise: { id: 111 },
          message: "Упражнение заменено на безопасный аналог",
        }),
      );

    const generated = await api.generateWorkout(
      {
        target_muscles: ["Quadriceps", "Glutes"],
        duration: 45,
        user_level_str: "Intermediate",
        equipment: ["Body Only"],
        injuries: ["Spine (Позвоночник)"],
      },
      "jwt-token",
    );
    expect(generated.workout_id).toBe(12);
    const feedback = await api.submitFeedback(
      { workout_item_id: 501, rating: 8, difficulty: "normal", comment: "Комфортно" },
      "jwt-token",
    );
    expect(feedback.is_skipped).toBe(false);
    const history = await api.getWorkoutHistory({ skip: 0, limit: 10 }, "jwt-token");
    await api.getWorkoutStats(30, "jwt-token");
    await api.getWorkout(12, "jwt-token");
    const replacement = await api.replaceWorkoutItem(501, { equipment: ["Body Only"] }, "jwt-token");
    expect(replacement.exercise.id).toBe(111);

    expect(history.items).toHaveLength(1);
    expect(history.contentRange).toBe("workouts 0-0/1");

    const generateCall = fetchMock.mock.calls[0];
    expect(generateCall[0]).toBe("http://localhost:8000/api/workouts/generate");
    expect(generateCall[1].method).toBe("POST");
    expect(JSON.parse(generateCall[1].body as string).duration).toBe(45);
    expect((generateCall[1].headers as Record<string, string>).Authorization).toBe(
      "Bearer jwt-token",
    );

    const feedbackCall = fetchMock.mock.calls[1];
    expect(feedbackCall[0]).toBe("http://localhost:8000/api/workouts/feedback");
    expect(JSON.parse(feedbackCall[1].body as string)).toEqual({
      workout_item_id: 501,
      rating: 8,
      difficulty: "normal",
      comment: "Комфортно",
    });

    expect(fetchMock.mock.calls[2][0]).toBe(
      "http://localhost:8000/api/workouts/history?skip=0&limit=10",
    );
    expect(fetchMock.mock.calls[3][0]).toBe(
      "http://localhost:8000/api/workouts/stats?period_days=30",
    );
    expect(fetchMock.mock.calls[4][0]).toBe("http://localhost:8000/api/workouts/12");
    expect(fetchMock.mock.calls[5][0]).toBe(
      "http://localhost:8000/api/workouts/items/501/replace",
    );
    expect(fetchMock.mock.calls[5][1].method).toBe("POST");
    expect(JSON.parse(fetchMock.mock.calls[5][1].body as string)).toEqual({
      equipment: ["Body Only"],
    });
  });

  it("методы профиля, здоровья и оборудования соответствуют замороженному контракту", async () => {
    fetchMock
      .mockResolvedValueOnce(mockResponse({ status: "ok", version: "1.0.0" }))
      .mockResolvedValueOnce(mockResponse({ status: "ok", database: "ok" }))
      .mockResolvedValueOnce(
        mockResponse({
          id: 1,
          name: "Анна",
          email: "anna@example.com",
          role: "user",
          level: "Beginner",
          equipment: ["Body Only"],
          injuries: ["Spine (Позвоночник)"],
        }),
      )
      .mockResolvedValueOnce(mockResponse({ id: 13, name: "TRX", word: "TRX" }))
      .mockResolvedValueOnce(
        mockResponse([{ id: 13, name: "TRX", word: "TRX" }], {
          headers: { "Content-Range": "equipment 0-0/1" },
        }),
      )
      .mockResolvedValueOnce(mockResponse({ id: 13, name: "TRX", word: "TRX" }))
      .mockResolvedValueOnce(mockResponse({ id: 13, name: "TRX", word: "TRX" }))
      .mockResolvedValueOnce(mockResponse({ id: 13, message: "Deleted successfully" }));

    await expect(api.health()).resolves.toEqual({ status: "ok", version: "1.0.0" });
    await expect(api.healthDb()).resolves.toEqual({ status: "ok", database: "ok" });
    const profile = await api.updateProfile(
      { level: "Beginner", equipment: ["Body Only"], injuries: ["Spine (Позвоночник)"] },
      "jwt-token",
    );
    expect(profile.level).toBe("Beginner");

    await expect(api.getEquipment(13, "admin-token")).resolves.toMatchObject({ name: "TRX" });
    await expect(
      api.listEquipment({ skip: 0, limit: 10 }, "admin-token"),
    ).resolves.toMatchObject({
      items: [{ id: 13, name: "TRX" }],
      contentRange: "equipment 0-0/1",
    });
    await api.createEquipment({ name: "TRX", word: "TRX" }, "admin-token");
    await api.updateEquipment(13, { name: "TRX", word: "TRX" }, "admin-token");
    await api.deleteEquipment(13, "admin-token");

    const updateProfileCall = fetchMock.mock.calls[2];
    expect(updateProfileCall[0]).toBe("http://localhost:8000/api/users/me/profile");
    expect(updateProfileCall[1].method).toBe("PUT");
    expect((updateProfileCall[1].headers as Record<string, string>).Authorization).toBe(
      "Bearer jwt-token",
    );
  });

  it("админские методы покрывают CRUD и query-параметры", async () => {
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      if (method === "DELETE") {
        return mockResponse({ id: 1, message: "Deleted successfully" });
      }
      if (method === "POST" || method === "PUT") {
        return mockResponse({ id: 1 }, { status: method === "POST" ? 201 : 200 });
      }
      if (String(url).includes("audit-log")) {
        return mockResponse([], { headers: { "Content-Range": "audit 0-0/0" } });
      }
      if (String(url).includes("stats")) {
        return mockResponse({ total_users: 2 });
      }
      if (String(url).includes("/users/")) {
        return mockResponse({ id: 7, name: "Иван", email: "ivan@example.com", role: "user" });
      }
      return mockResponse([], { headers: { "Content-Range": "items 0-0/0" } });
    });

    const list = await api.listDifficultyWords({ skip: 0, limit: 50 }, "admin-token");
    expect(list.items).toEqual([]);
    await api.getDifficultyWord(1, "admin-token");
    await api.createDifficultyWord({ word: "tempo", difficulty_mod: 0.7 }, "admin-token");
    await api.updateDifficultyWord(1, { word: "tempo", difficulty_mod: 0.9 }, "admin-token");
    await api.deleteDifficultyWord(1, "admin-token");

    await api.listInjuries({ skip: 0, limit: 50 }, "admin-token");
    await api.getInjury(1, "admin-token");
    await api.createInjury({ name: "Кифоз", word: "Spine_Load" }, "admin-token");
    await api.updateInjury(1, { name: "Кифоз", word: "Spine_Load" }, "admin-token");
    await api.deleteInjury(1, "admin-token");

    const settingsInput = {
      name: "Профиль",
      weight_body: 0.7,
      weight_equip: 0.2,
      weight_level: 0.5,
      is_active: true,
    };
    await api.listSettings({}, "admin-token");
    await api.getSettings(1, "admin-token");
    await api.createSettings(settingsInput, "admin-token");
    await api.updateSettings(1, settingsInput, "admin-token");
    await api.deleteSettings(1, "admin-token");

    await api.listUsers({}, "admin-token");
    await api.getUser(7, "admin-token");
    await api.updateUserRole(7, { role: "admin" }, "admin-token");

    await api.listAdminExercises({}, "admin-token");
    await api.getAdminExercise(101, "admin-token");
    const audit = await api.listAuditLog(
      { skip: 0, limit: 20, action: "generate_workout", user_id: 1, status: "success" },
      "admin-token",
    );
    expect(audit.contentRange).toBe("audit 0-0/0");
    await expect(api.getAdminStats("admin-token")).resolves.toEqual({ total_users: 2 });

    const auditCall = fetchMock.mock.calls.find(([url]) => String(url).includes("audit-log"));
    expect(auditCall?.[0]).toBe(
      "http://localhost:8000/api/admin/audit-log?skip=0&limit=20&action=generate_workout&user_id=1&status=success",
    );
    for (const [, init] of fetchMock.mock.calls) {
      expect((init.headers as Record<string, string>).Authorization).toBe("Bearer admin-token");
    }
  });
});
