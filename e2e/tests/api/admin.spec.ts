import { test, expect } from "../../fixtures/test";
import { uniqueEmail, uniqueName, uniqueTag, TEST_PASSWORD } from "../../utils/data";
import { ApiClient } from "../../utils/api-client";
import { withLock } from "../../utils/lock";

async function ignoreStatus(promise: Promise<unknown>): Promise<void> {
  try {
    await promise;
  } catch {
    // очистка не должна маскировать исходную ошибку теста
  }
}

test.describe("API: администрирование, RBAC, CRUD, 409/404/422", () => {
  test("API-16 RBAC: admin-маршруты возвращают 401 без токена и 403 для роли user", async ({ api, user, adminToken }) => {
    const adminGets = [
      "/api/admin/stats",
      "/api/admin/injuries",
      "/api/admin/equipment",
      "/api/admin/difficulty-words",
      "/api/admin/settings",
      "/api/admin/users",
      "/api/admin/exercises",
      "/api/admin/audit-log",
    ];
    for (const path of adminGets) {
      const anonymous = await api.get(path);
      expect(anonymous.status(), `${path} без токена`).toBe(401);
      const forbidden = await api.get(path, user.token);
      expect(forbidden.status(), `${path} роль user`).toBe(403);
      expect((await forbidden.json()) as { detail: string }).toEqual({ detail: "Доступ запрещён" });
    }

    const forbiddenCreate = await api.adminCreateInjury(user.token, { name: uniqueTag("forbidden"), word: "Spine_Load" });
    expect(forbiddenCreate.status()).toBe(403);

    const anonymousCreate = await api.adminCreateInjury("", { name: uniqueTag("anon"), word: "Spine_Load" });
    expect(anonymousCreate.status()).toBe(401);

    const adminStats = await api.adminStats(adminToken);
    expect(adminStats.status()).toBe(200);
  });

  test("API-17 ограничения (injuries): CRUD 201/200/409, повторный DELETE → 404, валидация 422", async ({ api, adminToken }) => {
    const name = uniqueTag("injury");
    const updatedName = `${name}-upd`;
    let createdId: number | null = null;

    try {
      const created = await api.adminCreateInjury(adminToken, { name, word: "Spine_Load" });
      expect(created.status()).toBe(201);
      const injury = (await created.json()) as { id: number; name: string; word: string };
      expect(injury).toEqual({ id: expect.any(Number), name, word: "Spine_Load" });
      createdId = injury.id;

      const duplicate = await api.adminCreateInjury(adminToken, { name, word: "Knee_Load" });
      expect(duplicate.status()).toBe(409);
      expect((await duplicate.json()) as { detail: string }).toEqual({ detail: expect.stringMatching(/уже существует/i) });

      const list = await api.adminListInjuries(adminToken);
      expect(list.status).toBe(200);
      expect(list.contentRange).toMatch(/^injuries \d+-\d+\/\d+$/);
      expect(list.items.some((item) => item.id === createdId)).toBe(true);

      const card = await api.get(`/api/admin/injuries/${createdId}`, adminToken);
      expect(card.status()).toBe(200);
      expect(await card.json()).toEqual({ id: createdId, name, word: "Spine_Load" });

      const updated = await api.put(`/api/admin/injuries/${createdId}`, adminToken, {
        name: updatedName,
        word: "Spine_Load",
      });
      expect(updated.status()).toBe(200);
      expect(await updated.json()).toEqual({ id: createdId, name: updatedName, word: "Spine_Load" });

      const invalid = await api.put(`/api/admin/injuries/${createdId}`, adminToken, { name: "", word: "" });
      expect(invalid.status()).toBe(422);

      const deleted = await api.adminDeleteInjury(adminToken, createdId);
      expect(deleted.status()).toBe(200);
      expect(await deleted.json()).toEqual({ id: createdId, message: expect.any(String) });

      const repeated = await api.adminDeleteInjury(adminToken, createdId);
      expect(repeated.status()).toBe(404);
      expect(await repeated.json()).toEqual({ detail: "Ресурс не найден" });

      const missingCard = await api.get(`/api/admin/injuries/${createdId}`, adminToken);
      expect(missingCard.status()).toBe(404);
      createdId = null;
    } finally {
      if (createdId !== null) {
        await ignoreStatus(api.adminDeleteInjury(adminToken, createdId));
      }
    }
  });

  test("API-18 слова сложности: CRUD, дубликат 409, отрицательный модификатор 422, повторный DELETE 404", async ({ api, adminToken }) => {
    const word = uniqueTag("tempo");
    let createdId: number | null = null;

    try {
      const created = await api.adminCreateWord(adminToken, { word, difficulty_mod: 0.7 });
      expect(created.status()).toBe(201);
      const body = (await created.json()) as { id: number; word: string; difficulty_mod: number };
      expect(body).toEqual({ id: expect.any(Number), word, difficulty_mod: 0.7 });
      createdId = body.id;

      const duplicate = await api.adminCreateWord(adminToken, { word, difficulty_mod: 0.5 });
      expect(duplicate.status()).toBe(409);

      const negative = await api.adminCreateWord(adminToken, { word: uniqueTag("neg"), difficulty_mod: -0.1 });
      expect(negative.status()).toBe(422);

      const empty = await api.adminCreateWord(adminToken, { word: "", difficulty_mod: 0.5 });
      expect(empty.status()).toBe(422);

      const updated = await api.put(`/api/admin/difficulty-words/${createdId}`, adminToken, {
        word,
        difficulty_mod: 0.9,
      });
      expect(updated.status()).toBe(200);
      expect((await updated.json()) as { difficulty_mod: number }).toEqual(
        expect.objectContaining({ id: createdId, word, difficulty_mod: 0.9 }),
      );

      const list = await api.adminListWords(adminToken);
      expect(list.status).toBe(200);
      expect(list.contentRange).toMatch(/^difficulty-words \d+-\d+\/\d+$/);
      expect(list.items.some((item) => item.id === createdId)).toBe(true);

      const deleted = await api.adminDeleteWord(adminToken, createdId);
      expect(deleted.status()).toBe(200);
      expect(await deleted.json()).toEqual({ id: createdId, message: expect.any(String) });

      const repeated = await api.adminDeleteWord(adminToken, createdId);
      expect(repeated.status()).toBe(404);
      createdId = null;
    } finally {
      if (createdId !== null) {
        await ignoreStatus(api.adminDeleteWord(adminToken, createdId));
      }
    }
  });

  test("API-19 инвентарь: CRUD, дубликат 409, используемый Body Only удалить нельзя (409), повторный DELETE 404", async ({ api, adminToken }) => {
    const name = uniqueTag("grip");
    let createdId: number | null = null;

    try {
      const created = await api.adminCreateEquipment(adminToken, { name, word: name });
      expect(created.status()).toBe(201);
      const body = (await created.json()) as { id: number; name: string; word: string };
      expect(body).toEqual({ id: expect.any(Number), name, word: name });
      createdId = body.id;

      const duplicate = await api.adminCreateEquipment(adminToken, { name, word: name });
      expect(duplicate.status()).toBe(409);

      const list = await api.adminListEquipment(adminToken);
      expect(list.status).toBe(200);
      expect(list.contentRange).toMatch(/^equipment \d+-\d+\/\d+$/);
      expect(list.items.some((item) => item.id === createdId)).toBe(true);

      const deleted = await api.adminDeleteEquipment(adminToken, createdId);
      expect(deleted.status()).toBe(200);
      expect(await deleted.json()).toEqual({ id: createdId, message: expect.any(String) });

      const repeated = await api.adminDeleteEquipment(adminToken, createdId);
      expect(repeated.status()).toBe(404);
      createdId = null;

      const bodyOnly = list.items.find((item) => item.name === "Body Only");
      expect(bodyOnly, "seed-инвентарь Body Only должен существовать").toBeTruthy();
      const used = await api.adminDeleteEquipment(adminToken, bodyOnly?.id as number);
      expect(used.status()).toBe(409);
      expect((await used.json()) as { detail: string }).toEqual({
        detail: expect.stringMatching(/используется/i),
      });
    } finally {
      if (createdId !== null) {
        await ignoreStatus(api.adminDeleteEquipment(adminToken, createdId));
      }
    }
  });

  test("API-20 веса модели: инвариант «ровно один активный», 409 для активного, активация нового, валидация 422", async ({ api, adminToken }) => {
    await withLock("admin-settings", async () => {
      const suffix = uniqueTag("weights");
      const initial = await api.adminListSettings(adminToken);
      expect(initial.status).toBe(200);
      const initialActive = initial.items.filter((item) => item.is_active === true);
      expect(initialActive).toHaveLength(1);
      const original = initialActive[0] as {
        id: number;
        name: string;
        weight_body: number;
        weight_equip: number;
        weight_level: number;
        is_active: boolean;
      };
      let createdId: number | null = null;

      try {
        const deactivate = await api.adminUpdateSetting(adminToken, original.id, {
          name: original.name,
          weight_body: original.weight_body,
          weight_equip: original.weight_equip,
          weight_level: original.weight_level,
          is_active: false,
        });
        expect(deactivate.status()).toBe(409);
        expect((await deactivate.json()) as { detail: string }).toEqual({
          detail: expect.stringMatching(/активный профиль/i),
        });

        const deleteActive = await api.adminDeleteSetting(adminToken, original.id);
        expect(deleteActive.status()).toBe(409);

        for (const invalid of [
          { name: uniqueTag("bad"), weight_body: -0.1, weight_equip: 0.2, weight_level: 0.5, is_active: false },
          { name: uniqueTag("bad"), weight_body: 0.5, weight_equip: 1.1, weight_level: 0.5, is_active: false },
          { name: "", weight_body: 0.5, weight_equip: 0.2, weight_level: 0.5, is_active: false },
        ]) {
          const response = await api.adminCreateSetting(adminToken, invalid);
          expect(response.status(), JSON.stringify(invalid)).toBe(422);
        }

        const created = await api.adminCreateSetting(adminToken, {
          name: suffix,
          weight_body: 0.7,
          weight_equip: 0.2,
          weight_level: 0.5,
          is_active: false,
        });
        expect(created.status()).toBe(201);
        const setting = (await created.json()) as { id: number; is_active: boolean };
        expect(setting.is_active).toBe(false);
        createdId = setting.id;

        const activate = await api.adminUpdateSetting(adminToken, createdId, {
          name: suffix,
          weight_body: 0.7,
          weight_equip: 0.2,
          weight_level: 0.5,
          is_active: true,
        });
        expect(activate.status()).toBe(200);
        expect((await activate.json()) as { is_active: boolean }).toEqual(
          expect.objectContaining({ id: createdId, is_active: true }),
        );

        const afterActivation = await api.adminListSettings(adminToken);
        const activeAfter = afterActivation.items.filter((item) => item.is_active === true);
        expect(activeAfter.map((item) => item.id)).toEqual([createdId]);
        const originalAfter = afterActivation.items.find((item) => item.id === original.id);
        expect(originalAfter?.is_active).toBe(false);

        // Восстанавливаем исходный активный профиль.
        const restore = await api.adminUpdateSetting(adminToken, original.id, {
          name: original.name,
          weight_body: original.weight_body,
          weight_equip: original.weight_equip,
          weight_level: original.weight_level,
          is_active: true,
        });
        expect(restore.status()).toBe(200);
        const restoredList = await api.adminListSettings(adminToken);
        expect(restoredList.items.filter((item) => item.is_active === true).map((item) => item.id)).toEqual([
          original.id,
        ]);

        const deleted = await api.adminDeleteSetting(adminToken, createdId);
        expect(deleted.status()).toBe(200);
        const repeated = await api.adminDeleteSetting(adminToken, createdId);
        expect(repeated.status()).toBe(404);
        createdId = null;
      } finally {
        if (createdId !== null) {
          await ignoreStatus(api.adminDeleteSetting(adminToken, createdId));
        }
        const check = await api.adminListSettings(adminToken);
        const activeNow = check.items.find((item) => item.is_active === true);
        if (!activeNow || activeNow.id !== original.id) {
          await ignoreStatus(
            api.adminUpdateSetting(adminToken, original.id, {
              name: original.name,
              weight_body: original.weight_body,
              weight_equip: original.weight_equip,
              weight_level: original.weight_level,
              is_active: true,
            }),
          );
        }
      }
    });
  });

  test("API-21 пользователи: список и пагинация с Content-Range, смена роли 200, 404/422, доступ только admin", async ({ api, user, adminToken }) => {
    try {
      const page = await api.adminListUsers(adminToken, 0, 2);
      expect(page.status).toBe(200);
      expect(page.items).toHaveLength(2);
      expect(page.contentRange).toMatch(/^users 0-1\/\d+$/);
      expect(page.total).toBeGreaterThanOrEqual(3);

      const card = await api.get(`/api/admin/users/${user.id}`, adminToken);
      expect(card.status()).toBe(200);
      expect(await card.json()).toEqual(
        expect.objectContaining({ id: user.id, email: user.email, role: "user" }),
      );

      const promoted = await api.adminUpdateUserRole(adminToken, user.id, "admin");
      expect(promoted.status()).toBe(200);
      expect((await promoted.json()) as { role: string }).toEqual(expect.objectContaining({ id: user.id, role: "admin" }));
      const meAfter = await api.me(user.token);
      expect(meAfter.role).toBe("admin");

      const demoted = await api.adminUpdateUserRole(adminToken, user.id, "user");
      expect(demoted.status()).toBe(200);
      expect(((await demoted.json()) as { role: string }).role).toBe("user");

      const invalidRole = await api.adminUpdateUserRole(adminToken, user.id, "superadmin");
      expect(invalidRole.status()).toBe(422);

      const missing = await api.adminUpdateUserRole(adminToken, 99999999, "admin");
      expect(missing.status()).toBe(404);

      const forbidden = await api.adminUpdateUserRole(user.token, user.id, "admin");
      expect(forbidden.status()).toBe(403);

      const invalidPage = await api.get("/api/admin/users", adminToken, { skip: -1, limit: 10 });
      expect(invalidPage.status()).toBe(422);
    } finally {
      await ignoreStatus(api.adminUpdateUserRole(adminToken, user.id, "user"));
    }
  });

  test("API-22 упражнения, аудит и статистика админки: контракт, фильтры, пагинация, 422 и 404", async ({ api, adminToken }) => {
    const exercises = await api.adminListExercises(adminToken, 0, 10);
    expect(exercises.status).toBe(200);
    expect(exercises.items).toHaveLength(10);
    expect(exercises.contentRange).toMatch(/^exercises 0-9\/2909$/);
    const firstId = exercises.items[0].id;

    const detail = await api.get(`/api/admin/exercises/${firstId}`, adminToken);
    expect(detail.status()).toBe(200);
    const detailBody = (await detail.json()) as { id: number; features: Record<string, unknown> };
    expect(detailBody.id).toBe(firstId);
    expect(detailBody.features && typeof detailBody.features === "object").toBe(true);

    const missingExercise = await api.get("/api/admin/exercises/99999999", adminToken);
    expect(missingExercise.status()).toBe(404);
    const invalidExercise = await api.get("/api/admin/exercises/0", adminToken);
    expect(invalidExercise.status()).toBe(422);

    // Гарантируем минимум две записи аудита, созданные этим тестом (журнал общий для всех воркеров).
    const injuryName = uniqueTag("audit-injury");
    const createdInjury = await api.adminCreateInjury(adminToken, { name: injuryName, word: "Spine_Load" });
    expect(createdInjury.status()).toBe(201);
    const createdInjuryId = ((await createdInjury.json()) as { id: number }).id;
    const deletedInjury = await api.adminDeleteInjury(adminToken, createdInjuryId);
    expect(deletedInjury.status()).toBe(200);

    const audit = await api.adminAudit(adminToken, { limit: 10, skip: 0 });
    expect(audit.status).toBe(200);
    expect(audit.contentRange).toMatch(/^audit-log \d+-\d+\/\d+$/);
    for (const entry of audit.items) {
      expect(entry).toEqual(
        expect.objectContaining({
          id: expect.any(Number),
          actor: expect.any(String),
          action: expect.any(String),
          status: expect.stringMatching(/^(success|error|denied)$/),
          created_at: expect.any(String),
        }),
      );
    }

    const successOnly = await api.adminAudit(adminToken, { status: "success", limit: 20 });
    expect(successOnly.status).toBe(200);
    expect(successOnly.items.length).toBeGreaterThan(0);
    expect(successOnly.items.every((entry) => entry.status === "success")).toBe(true);

    const createOnly = await api.adminAudit(adminToken, { action: "create_injury", limit: 20 });
    expect(createOnly.status).toBe(200);
    expect(createOnly.items.length).toBeGreaterThan(0);
    expect(createOnly.items.every((entry) => entry.action === "create_injury")).toBe(true);

    // Пагинация проверяется структурно: журнал аудита живой и может пополняться параллельными
    // тестами, поэтому сравнивать id записей между двумя запросами некорректно.
    const page = await api.adminAudit(adminToken, { skip: 0, limit: 1 });
    expect(page.status).toBe(200);
    expect(page.items).toHaveLength(1);
    expect(page.contentRange).toMatch(/^audit-log 0-0\/\d+$/);
    const secondPage = await api.adminAudit(adminToken, { skip: 1, limit: 1 });
    expect(secondPage.status).toBe(200);
    expect(secondPage.items).toHaveLength(1);
    expect(secondPage.contentRange).toMatch(/^audit-log 1-1\/\d+$/);

    const invalidStatus = await api.adminAudit(adminToken, { status: "weird" });
    expect(invalidStatus.status).toBe(422);
    const invalidUser = await api.adminAudit(adminToken, { user_id: 0 });
    expect(invalidUser.status).toBe(422);
    const invalidPage = await api.adminAudit(adminToken, { skip: -1, limit: 10 });
    expect(invalidPage.status).toBe(422);

    const statsResponse = await api.adminStats(adminToken);
    expect(statsResponse.status()).toBe(200);
    const stats = (await statsResponse.json()) as Record<string, unknown>;
    expect(stats).toEqual(
      expect.objectContaining({
        users_total: expect.any(Number),
        workouts_total: expect.any(Number),
        exercises_total: 2909,
        feedback_total: expect.any(Number),
        active_settings: 1,
      }),
    );
  });

  test("API-23 гибридная подготовка: данные пользователя, созданные через API, доступны в /me и админке", async ({ api, adminToken }) => {
    const email = uniqueEmail("api-hybrid");
    const name = uniqueName("Hybrid");
    const created = await api.post("/api/users/register", undefined, { name, email, password: TEST_PASSWORD });
    expect(created.status()).toBe(201);
    const user = (await created.json()) as { id: number };
    const token = await api.login(email, TEST_PASSWORD);

    const profile = await api.updateProfile(token, {
      level: "Expert",
      equipment: ["Body Only", "Kettlebells"],
      injuries: ["Knee (Колени)"],
    });
    expect(profile.level).toBe("Expert");

    const me = await api.me(token);
    expect(me).toEqual(
      expect.objectContaining({
        id: user.id,
        name,
        email,
        role: "user",
        level: "Expert",
        equipment: ["Body Only", "Kettlebells"],
        injuries: ["Knee (Колени)"],
      }),
    );

    const adminCard = await api.get(`/api/admin/users/${user.id}`, adminToken);
    expect(adminCard.status()).toBe(200);
    expect(await adminCard.json()).toEqual(
      expect.objectContaining({ id: user.id, email, level: "Expert", injuries: ["Knee (Колени)"] }),
    );
  });
});
