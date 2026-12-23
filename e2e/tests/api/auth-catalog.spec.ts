import { test, expect } from "../../fixtures/test";
import { TEST_PASSWORD, uniqueEmail, uniqueName } from "../../utils/data";

/**
 * API-тесты аутентификации, профиля, справочников и каталога.
 * Контракт: AI-Coach-backend/openapi/openapi.yaml.
 */
test.describe("API: health, auth, профиль, каталог", () => {
  test("API-01 health: /health и /health/db возвращают 200 и JSON по контракту", async ({ api }) => {
    const health = await api.get("/health");
    expect(health.status()).toBe(200);
    const healthBody = (await health.json()) as { status: string; version: string };
    expect(healthBody.status).toBe("ok");
    expect(typeof healthBody.version).toBe("string");
    expect(healthBody.version.length).toBeGreaterThan(0);

    const db = await api.get("/health/db");
    expect(db.status()).toBe(200);
    expect(await db.json()).toEqual({ status: "ok", database: "ok" });
  });

  test("API-02 регистрация: 201 UserOut, дубликат e-mail → 400, невалидные e-mail/пароль → 422", async ({ api }) => {
    const email = uniqueEmail("api-reg");
    const payload = { name: uniqueName("API"), email, password: TEST_PASSWORD };

    const created = await api.post("/api/users/register", undefined, payload);
    expect(created.status()).toBe(201);
    const body = (await created.json()) as Record<string, unknown>;
    expect(body).toEqual(
      expect.objectContaining({
        id: expect.any(Number),
        name: payload.name,
        email,
        role: "user",
        level: null,
        equipment: [],
        injuries: [],
      }),
    );

    const duplicate = await api.post("/api/users/register", undefined, payload);
    expect(duplicate.status()).toBe(400);
    expect((await duplicate.json()) as { detail: string }).toEqual({
      detail: expect.stringMatching(/уже существует/i),
    });

    const badEmail = await api.post("/api/users/register", undefined, { ...payload, email: "not-an-email" });
    expect(badEmail.status()).toBe(422);
    expect(Array.isArray(((await badEmail.json()) as { detail: unknown }).detail)).toBe(true);

    const shortPassword = await api.post("/api/users/register", undefined, {
      ...payload,
      email: uniqueEmail("api-reg-short"),
      password: "short",
    });
    expect(shortPassword.status()).toBe(422);
  });

  test("API-03 вход: 200 Bearer JWT, неверный пароль/неизвестный e-mail → 401, пустое тело → 422", async ({ api, user }) => {
    const ok = await api.postForm("/api/users/login", { username: user.email, password: user.password });
    expect(ok.status()).toBe(200);
    const token = (await ok.json()) as { access_token: string; token_type: string };
    expect(token.token_type.toLowerCase()).toBe("bearer");
    expect(token.access_token.split(".")).toHaveLength(3);

    const wrongPassword = await api.postForm("/api/users/login", { username: user.email, password: "WrongPass123!" });
    expect(wrongPassword.status()).toBe(401);
    expect((await wrongPassword.json()) as { detail: string }).toEqual({ detail: "Неверный email или пароль" });

    const unknownUser = await api.postForm("/api/users/login", {
      username: uniqueEmail("nobody"),
      password: TEST_PASSWORD,
    });
    expect(unknownUser.status()).toBe(401);

    const empty = await api.postForm("/api/users/login", {});
    expect(empty.status()).toBe(422);
  });

  test("API-04 /me и профиль: Bearer/JWT, 401 без токена и с битым токеном, частичное обновление", async ({ api, user }) => {
    const me = await api.get("/api/users/me", user.token);
    expect(me.status()).toBe(200);
    expect(await me.json()).toEqual(
      expect.objectContaining({ id: user.id, email: user.email, role: "user", equipment: [], injuries: [] }),
    );

    const noToken = await api.get("/api/users/me");
    expect(noToken.status()).toBe(401);
    expect((await noToken.json()) as { detail: string }).toEqual({ detail: expect.any(String) });

    const badToken = await api.get("/api/users/me", "not-a-valid-jwt");
    expect(badToken.status()).toBe(401);

    const updatedLevel = await api.put("/api/users/me/profile", user.token, {
      level: "Intermediate",
      equipment: ["Body Only", "Dumbbell"],
      injuries: ["Spine (Позвоночник)"],
    });
    expect(updatedLevel.status()).toBe(200);
    expect(await updatedLevel.json()).toEqual(
      expect.objectContaining({
        level: "Intermediate",
        equipment: ["Body Only", "Dumbbell"],
        injuries: ["Spine (Позвоночник)"],
      }),
    );

    // Частичное обновление: меняем только уровень — списки сохраняются.
    const partial = await api.put("/api/users/me/profile", user.token, { level: "Expert" });
    expect(partial.status()).toBe(200);
    expect(await partial.json()).toEqual(
      expect.objectContaining({
        level: "Expert",
        equipment: ["Body Only", "Dumbbell"],
        injuries: ["Spine (Позвоночник)"],
      }),
    );

    // Пустой список очищает поле.
    const cleared = await api.put("/api/users/me/profile", user.token, { injuries: [] });
    expect(cleared.status()).toBe(200);
    expect(await cleared.json()).toEqual(expect.objectContaining({ level: "Expert", injuries: [] }));

    const invalidLevel = await api.put("/api/users/me/profile", user.token, { level: "Guru" });
    expect(invalidLevel.status()).toBe(422);

    const unknownEquipment = await api.put("/api/users/me/profile", user.token, { equipment: ["Unknown Machine"] });
    expect(unknownEquipment.status()).toBe(400);

    const unauthorizedUpdate = await api.put("/api/users/me/profile", "bad-token", { level: "Beginner" });
    expect(unauthorizedUpdate.status()).toBe(401);
  });

  test("API-05 восстановление пароля: 202 для существующего и неизвестного e-mail, 422 для невалидного, confirm 400/422", async ({ api, user }) => {
    const existing = await api.post("/api/users/password-reset", undefined, { email: user.email });
    expect(existing.status()).toBe(202);
    const existingBody = (await existing.json()) as { detail: string };
    expect(existingBody.detail.length).toBeGreaterThan(0);

    const unknown = await api.post("/api/users/password-reset", undefined, { email: uniqueEmail("unknown") });
    expect(unknown.status()).toBe(202);
    const unknownBody = (await unknown.json()) as { detail: string };
    // Ответ не раскрывает существование аккаунта.
    expect(unknownBody).toEqual(existingBody);

    const invalidEmail = await api.post("/api/users/password-reset", undefined, { email: "bad-email" });
    expect(invalidEmail.status()).toBe(422);

    const invalidToken = await api.post("/api/users/password-reset/confirm", undefined, {
      token: "invalid-token-1234567890",
      new_password: "NewPassword123!",
    });
    expect(invalidToken.status()).toBe(400);
    expect((await invalidToken.json()) as { detail: string }).toEqual({ detail: expect.any(String) });

    const shortToken = await api.post("/api/users/password-reset/confirm", undefined, {
      token: "short",
      new_password: "NewPassword123!",
    });
    expect(shortToken.status()).toBe(422);

    const shortPassword = await api.post("/api/users/password-reset/confirm", undefined, {
      token: "invalid-token-1234567890",
      new_password: "short",
    });
    expect(shortPassword.status()).toBe(422);
  });

  test("API-06 form-data: справочники анкеты соответствуют контракту FormData", async ({ api }) => {
    const response = await api.get("/api/workouts/form-data");
    expect(response.status()).toBe(200);
    const data = (await response.json()) as Record<string, unknown>;
    expect(Object.keys(data).sort()).toEqual(["equipment", "injuries", "levels", "muscles", "types"]);
    for (const key of ["muscles", "equipment", "injuries", "levels", "types"]) {
      expect(Array.isArray(data[key]), `${key} должен быть массивом`).toBe(true);
      expect((data[key] as unknown[]).length).toBeGreaterThan(0);
    }
    expect(data.levels).toEqual(["Beginner", "Intermediate", "Expert"]);
    expect(data.equipment as string[]).toEqual(expect.arrayContaining(["Body Only", "Dumbbell"]));
    expect(data.injuries as string[]).toEqual(
      expect.arrayContaining(["Knee (Колени)", "Spine (Позвоночник)", "Shoulder (Плечи)"]),
    );
    expect(data.muscles as string[]).toEqual(expect.arrayContaining(["Quadriceps", "Glutes", "Chest"]));
  });

  test("API-07 каталог: Content-Range, пагинация, поиск без учёта регистра, комбинированные фильтры", async ({ api }) => {
    const first = await api.exercises(undefined, { skip: 0, limit: 5 });
    expect(first.status).toBe(200);
    expect(first.items).toHaveLength(5);
    expect(first.contentRange).toMatch(/^exercises 0-4\/\d+$/);
    expect(first.total).toBe(2909);
    for (const item of first.items) {
      expect(item).toEqual(
        expect.objectContaining({
          id: expect.any(Number),
          title: expect.any(String),
          body_part: expect.any(String),
          equipment: expect.any(String),
          level: expect.stringMatching(/^(Beginner|Intermediate|Expert)$/),
          type: expect.any(String),
          is_compound: expect.any(Number),
        }),
      );
    }

    const second = await api.exercises(undefined, { skip: 5, limit: 5 });
    expect(second.status).toBe(200);
    expect(second.contentRange).toMatch(/^exercises 5-9\/2909$/);
    const firstIds = new Set(first.items.map((item) => item.id));
    expect(second.items.every((item) => !firstIds.has(item.id))).toBe(true);

    const search = await api.exercises(undefined, { q: "press", limit: 20 });
    expect(search.status).toBe(200);
    expect(search.items.length).toBeGreaterThan(0);
    expect(search.total).toBeGreaterThan(0);
    expect(search.items.every((item) => item.title.toLowerCase().includes("press"))).toBe(true);

    const searchUpper = await api.exercises(undefined, { q: "PRESS", limit: 5 });
    expect(searchUpper.status).toBe(200);
    expect(searchUpper.total).toBe(search.total);

    const filtered = await api.exercises(undefined, {
      body_part: "Quadriceps",
      equipment: "Body Only",
      level: "Beginner",
      limit: 50,
    });
    expect(filtered.status).toBe(200);
    expect(filtered.total).toBeGreaterThan(0);
    expect(filtered.items.length).toBe(filtered.total);
    for (const item of filtered.items) {
      expect(item.body_part).toBe("Quadriceps");
      expect(item.equipment).toBe("Body Only");
      expect(item.level).toBe("Beginner");
    }

    const byType = await api.exercises(undefined, { body_part: "Quadriceps", type: "Stretching", limit: 50 });
    expect(byType.status).toBe(200);
    expect(byType.total).toBeGreaterThan(0);
    for (const item of byType.items) {
      expect(item.body_part).toBe("Quadriceps");
      expect(item.type).toBe("Stretching");
    }

    const empty = await api.exercises(undefined, { q: "zzzz-no-such-exercise-zzzz", limit: 10 });
    expect(empty.status).toBe(200);
    expect(empty.items).toEqual([]);
    expect(empty.contentRange).toMatch(/^exercises \*\/0$/);
  });

  test("API-08 каталог: границы параметров → 422, карточка 200/404/422", async ({ api }) => {
    expect((await api.get("/api/exercises", undefined, { skip: 0, limit: 0 })).status()).toBe(422);
    expect((await api.get("/api/exercises", undefined, { skip: 0, limit: 101 })).status()).toBe(422);
    expect((await api.get("/api/exercises", undefined, { skip: -1, limit: 10 })).status()).toBe(422);
    expect((await api.get("/api/exercises", undefined, { q: "x".repeat(101), limit: 10 })).status()).toBe(422);

    const list = await api.exercises(undefined, { limit: 1 });
    const exerciseId = list.items[0].id;

    const card = await api.get(`/api/exercises/${exerciseId}`);
    expect(card.status()).toBe(200);
    const body = (await card.json()) as Record<string, unknown>;
    expect(body).toEqual(
      expect.objectContaining({
        id: exerciseId,
        title: expect.any(String),
        is_compound: expect.any(Number),
        features: expect.any(Object),
      }),
    );

    const missing = await api.get("/api/exercises/99999999");
    expect(missing.status()).toBe(404);
    expect(await missing.json()).toEqual({ detail: "Ресурс не найден" });

    const zero = await api.get("/api/exercises/0");
    expect(zero.status()).toBe(422);
    const text = await zero.text();
    expect(text.length).toBeGreaterThan(0);
  });
});
