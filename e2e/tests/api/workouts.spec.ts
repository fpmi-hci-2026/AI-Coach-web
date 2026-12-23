import { test, expect } from "../../fixtures/test";
import {
  DEFAULT_GENERATE_PAYLOAD,
  SPINE_INJURY,
  uniqueEmail,
  TEST_PASSWORD,
} from "../../utils/data";
import { ApiClient, TestUser } from "../../utils/api-client";

async function registerExtraUser(api: ApiClient, prefix: string): Promise<TestUser> {
  const email = uniqueEmail(prefix);
  const name = `${prefix} user`;
  const password = TEST_PASSWORD;
  const response = await api.post("/api/users/register", undefined, { name, email, password });
  expect(response.status()).toBe(201);
  const created = (await response.json()) as { id: number };
  const token = await api.login(email, password);
  return { id: created.id, name, email, password, token };
}

test.describe("API: генерация, безопасность, feedback, замена, история, статистика", () => {
  test("API-09 generate: 401 без токена, 200 WorkoutResponse со схемой, планом, заминкой и safety", async ({ api, user }) => {
    const unauthorized = await api.post("/api/workouts/generate", undefined, DEFAULT_GENERATE_PAYLOAD);
    expect(unauthorized.status()).toBe(401);

    const response = await api.post("/api/workouts/generate", user.token, DEFAULT_GENERATE_PAYLOAD);
    expect(response.status()).toBe(200);
    const body = (await response.json()) as {
      workout_id: number;
      error: boolean;
      message: string | null;
      plan: Array<Record<string, unknown>>;
      cooldown: Array<Record<string, unknown>>;
      safety: Record<string, unknown>;
    };
    expect(body.workout_id).toBeGreaterThan(0);
    expect(body.error).toBe(false);
    expect(body.message).toBeNull();
    expect(Array.isArray(body.plan)).toBe(true);
    expect(body.plan.length).toBeGreaterThan(0);
    expect(Array.isArray(body.cooldown)).toBe(true);
    expect(body.cooldown.length).toBeGreaterThan(0);

    for (const item of [...body.plan, ...body.cooldown]) {
      expect(item).toEqual(
        expect.objectContaining({
          id: expect.any(Number),
          workout_item_id: expect.any(Number),
          title: expect.any(String),
          body_part: expect.any(String),
          equipment: expect.any(String),
          level: expect.stringMatching(/^(Beginner|Intermediate|Expert)$/),
          type: expect.any(String),
          slot_type: expect.any(String),
          xai: expect.any(String),
          safety_verified: true,
        }),
      );
      expect((item.xai as string).length).toBeGreaterThan(10);
    }

    expect(body.safety).toEqual(
      expect.objectContaining({
        applied_injuries: [],
        blocked_flags: [],
        excluded_count: expect.any(Number),
        safety_guarantee: expect.stringContaining("0%"),
      }),
    );

    // Семантика equipment=[] — только собственный вес.
    const bodyOnly = await api.generate(user.token, { ...DEFAULT_GENERATE_PAYLOAD, equipment: [] });
    expect(bodyOnly.plan.length).toBeGreaterThan(0);
    expect([...bodyOnly.plan, ...bodyOnly.cooldown].every((item) => item.equipment === "Body Only")).toBe(true);
  });

  test("API-10 generate: валидация duration 29/121, пустых/9 мышц и уровня → 422", async ({ api, user }) => {
    const base = DEFAULT_GENERATE_PAYLOAD;
    const cases: Array<Record<string, unknown>> = [
      { ...base, duration: 29 },
      { ...base, duration: 121 },
      { ...base, target_muscles: [] },
      {
        ...base,
        target_muscles: ["Chest", "Quadriceps", "Glutes", "Lats", "Biceps", "Triceps", "Shoulders", "Calves", "Neck"],
      },
      { ...base, user_level_str: "Guru" },
    ];
    for (const payload of cases) {
      const response = await api.post("/api/workouts/generate", user.token, payload);
      expect(response.status(), `payload: ${JSON.stringify(payload)}`).toBe(422);
      const body = (await response.json()) as { detail: unknown };
      expect(Array.isArray(body.detail)).toBe(true);
    }

    const min = await api.post("/api/workouts/generate", user.token, { ...base, duration: 30 });
    expect(min.status()).toBe(200);
    const max = await api.post("/api/workouts/generate", user.token, { ...base, duration: 120 });
    expect(max.status()).toBe(200);
  });

  test("API-11 безопасность: ограничение Spine исключает Spine_Load=1; injuries=[] отключает ограничение; профиль через null", async ({ api, user }) => {
    const safe = await api.generate(user.token, {
      ...DEFAULT_GENERATE_PAYLOAD,
      injuries: [SPINE_INJURY],
    });
    expect(safe.safety.applied_injuries).toEqual([SPINE_INJURY]);
    expect(safe.safety.blocked_flags).toContain("Spine_Load");
    expect(safe.safety.excluded_count).toBeGreaterThan(0);

    const details = await api.getWorkout(user.token, safe.workout_id);
    expect(details.items.length).toBeGreaterThan(0);
    expect(details.safety.applied_injuries).toEqual([SPINE_INJURY]);
    for (const item of details.items) {
      expect(item.exercise.features?.Spine_Load, `${item.exercise.title}: Spine_Load`).toBe(0);
      expect(item.xai).toContain("Spine_Load");
    }

    // Явный [] отключает ограничения из профиля.
    await api.updateProfile(user.token, { injuries: [SPINE_INJURY], equipment: ["Body Only", "Dumbbell"] });
    const ignored = await api.generate(user.token, { ...DEFAULT_GENERATE_PAYLOAD, injuries: [] });
    expect(ignored.safety.applied_injuries).toEqual([]);
    expect(ignored.safety.blocked_flags).toEqual([]);

    // null/отсутствие поля — берутся ограничения из профиля.
    const fromProfile = await api.generate(user.token, {
      target_muscles: ["Quadriceps"],
      duration: 45,
      user_level_str: "Beginner",
    });
    expect(fromProfile.safety.applied_injuries).toEqual([SPINE_INJURY]);
    expect(fromProfile.safety.blocked_flags).toContain("Spine_Load");
  });

  test("API-12 GET /workouts/{id}: владелец 200, чужой 403, несуществующий 404, без токена 401", async ({ api, user }) => {
    const generated = await api.generate(user.token);
    const details = await api.getWorkout(user.token, generated.workout_id);
    expect(details.id).toBe(generated.workout_id);
    expect(details.items.length).toBe(generated.plan.length + generated.cooldown.length);
    const sortedOrders = details.items.map((item) => item.order);
    expect(sortedOrders).toEqual([...sortedOrders].sort((a, b) => a - b));
    for (const item of details.items) {
      expect(item).toEqual(
        expect.objectContaining({
          workout_item_id: expect.any(Number),
          order: expect.any(Number),
          slot_type: expect.any(String),
          is_skipped: false,
          rating: null,
          xai: expect.any(String),
          exercise: expect.objectContaining({
            id: expect.any(Number),
            title: expect.any(String),
            features: expect.any(Object),
          }),
        }),
      );
    }

    const other = await registerExtraUser(api, "api-foreign");
    const foreignGet = await api.get(`/api/workouts/${generated.workout_id}`, other.token);
    expect(foreignGet.status()).toBe(403);
    expect(await foreignGet.json()).toEqual({ detail: "Доступ запрещён" });

    const missing = await api.get("/api/workouts/99999999", user.token);
    expect(missing.status()).toBe(404);

    const anonymous = await api.get(`/api/workouts/${generated.workout_id}`);
    expect(anonymous.status()).toBe(401);
  });

  test("API-13 feedback: rating 0/11 → 422, -1 пропуск, 1..10 upsert, чужой 403, несуществующий 404, без токена 401", async ({ api, user }) => {
    const generated = await api.generate(user.token);
    const itemId = generated.plan[0].workout_item_id;
    const other = await registerExtraUser(api, "api-feedback");

    for (const badRating of [0, 11, 100, -2]) {
      const invalid = await api.feedback(user.token, itemId, badRating);
      expect(invalid.status(), `rating=${badRating}`).toBe(422);
    }

    const skipped = await api.feedback(user.token, itemId, -1);
    expect(skipped.status()).toBe(200);
    expect(await skipped.json()).toEqual(
      expect.objectContaining({ success: true, workout_item_id: itemId, rating: -1, is_skipped: true }),
    );

    let details = await api.getWorkout(user.token, generated.workout_id);
    let item = details.items.find((entry) => entry.workout_item_id === itemId);
    expect(item?.rating).toBe(-1);
    expect(item?.is_skipped).toBe(true);

    for (const rating of [1, 10, 8, 6]) {
      const response = await api.feedback(user.token, itemId, rating);
      expect(response.status()).toBe(200);
      expect(await response.json()).toEqual(
        expect.objectContaining({ success: true, rating, is_skipped: false }),
      );
    }
    details = await api.getWorkout(user.token, generated.workout_id);
    item = details.items.find((entry) => entry.workout_item_id === itemId);
    expect(item?.rating).toBe(6);
    expect(item?.is_skipped).toBe(false);

    const foreign = await api.feedback(other.token, itemId, 5);
    expect(foreign.status()).toBe(403);

    const missing = await api.feedback(user.token, 99999999, 5);
    expect(missing.status()).toBe(404);

    const anonymous = await api.feedback("", itemId, 5);
    expect(anonymous.status()).toBe(401);
  });

  test("API-14 replace: безопасный аналог 200/409 по контракту, сброс пропуска и оценки -1, чужой 403, 404, 401", async ({ api, user }) => {
    const generated = await api.generate(user.token);
    const details = await api.getWorkout(user.token, generated.workout_id);
    const other = await registerExtraUser(api, "api-replace");

    let replacedItemId: number | null = null;
    let previousTitle: string | null = null;
    for (const item of details.items) {
      const response = await api.replace(user.token, item.workout_item_id, {});
      const body = (await response.json()) as Record<string, unknown>;
      if (response.status() === 409) {
        expect(typeof body.detail).toBe("string");
        continue;
      }
      expect(response.status()).toBe(200);
      expect(body).toEqual(
        expect.objectContaining({
          workout_item_id: item.workout_item_id,
          previous_exercise: expect.objectContaining({ title: item.exercise.title }),
          exercise: expect.objectContaining({
            title: expect.any(String),
            body_part: expect.any(String),
            xai: expect.any(String),
            safety_verified: true,
          }),
          message: expect.any(String),
        }),
      );
      const exercise = body.exercise as { title: string; body_part: string };
      expect(exercise.title).not.toBe(item.exercise.title);
      expect(exercise.body_part).toBe(item.exercise.body_part);
      expect(body.previous_exercise).toEqual(expect.objectContaining({ title: item.exercise.title }));
      replacedItemId = item.workout_item_id;
      previousTitle = item.exercise.title;
      break;
    }
    expect(replacedItemId, "должен найтись хотя бы один заменяемый элемент").not.toBeNull();

    const updated = await api.getWorkout(user.token, generated.workout_id);
    const replaced = updated.items.find((entry) => entry.workout_item_id === replacedItemId);
    expect(replaced?.exercise.title).not.toBe(previousTitle);
    expect(replaced?.is_skipped).toBe(false);
    expect(replaced?.rating).toBe(-1);

    const foreign = await api.replace(other.token, replacedItemId as number, {});
    expect(foreign.status()).toBe(403);

    const missing = await api.replace(user.token, 99999999, {});
    expect(missing.status()).toBe(404);

    const anonymous = await api.replace("", replacedItemId as number, {});
    expect(anonymous.status()).toBe(401);
  });

  test("API-15 история и статистика: Content-Range, порядок новые→старые, агрегаты, period_days 422", async ({ api, user }) => {
    const emptyHistory = await api.history(user.token, { skip: 0, limit: 10 });
    expect(emptyHistory.status).toBe(200);
    expect(emptyHistory.items).toEqual([]);
    expect(emptyHistory.contentRange).toBe("workouts */0");

    const emptyStats = await api.stats(user.token, 30);
    expect(emptyStats).toEqual(
      expect.objectContaining({ period_days: 30, total_workouts: 0, total_minutes: 0, avg_rating: null }),
    );

    const first = await api.generate(user.token, { ...DEFAULT_GENERATE_PAYLOAD, duration: 45 });
    const second = await api.generate(user.token, { ...DEFAULT_GENERATE_PAYLOAD, duration: 30 });
    const ratedItemId = second.plan[0].workout_item_id;
    const skippedItemId = second.plan[1].workout_item_id;
    expect((await api.feedback(user.token, ratedItemId, 8)).status()).toBe(200);
    expect((await api.feedback(user.token, skippedItemId, -1)).status()).toBe(200);

    const history = await api.history(user.token, { skip: 0, limit: 10 });
    expect(history.status).toBe(200);
    expect(history.contentRange).toBe("workouts 0-1/2");
    expect(history.total).toBe(2);
    expect(history.items.map((entry) => entry.id)).toEqual([second.workout_id, first.workout_id]);
    for (const entry of history.items) {
      expect(entry).toEqual(
        expect.objectContaining({
          id: expect.any(Number),
          date: expect.any(String),
          exercises_count: expect.any(Number),
          exercises: expect.any(Array),
        }),
      );
      expect(new Date(entry.date).toString()).not.toBe("Invalid Date");
    }
    const secondEntry = history.items[0];
    expect(secondEntry.duration).toBe(30);
    expect(secondEntry.muscles).toEqual(["Quadriceps"]);
    const rated = secondEntry.exercises.find((exercise) => exercise.workout_item_id === ratedItemId);
    const skipped = secondEntry.exercises.find((exercise) => exercise.workout_item_id === skippedItemId);
    expect(rated).toEqual(expect.objectContaining({ rating: 8, skipped: false }));
    expect(skipped).toEqual(expect.objectContaining({ rating: -1, skipped: true }));

    const page = await api.history(user.token, { skip: 1, limit: 1 });
    expect(page.contentRange).toBe("workouts 1-1/2");
    expect(page.items.map((entry) => entry.id)).toEqual([first.workout_id]);

    const stats = await api.stats(user.token, 30);
    expect(stats.period_days).toBe(30);
    expect(stats.total_workouts).toBe(2);
    expect(stats.total_minutes).toBe(75);
    expect(stats.avg_rating).toBe(8);
    expect(stats.by_muscle).toEqual({ Quadriceps: 2 });
    expect(stats.skipped_count).toBe(1);

    const weekStats = await api.stats(user.token, 7);
    expect(weekStats).toEqual(expect.objectContaining({ period_days: 7, total_workouts: 2 }));

    for (const badPeriod of [0, 366, -5]) {
      const invalid = await api.get("/api/workouts/stats", user.token, { period_days: badPeriod });
      expect(invalid.status(), `period_days=${badPeriod}`).toBe(422);
    }
    const invalidHistory = await api.get("/api/workouts/history", user.token, { skip: -1, limit: 10 });
    expect(invalidHistory.status()).toBe(422);
  });
});
