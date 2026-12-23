import { test, expect } from "../../fixtures/test";
import { ProfilePage } from "../../pages/profile.page";
import { SPINE_INJURY } from "../../utils/data";

test.describe("UI: профиль пользователя", () => {
  test("просмотр профиля: учётная запись, текущие параметры и выбранные чипы", async ({ page, user, api, loginAs }) => {
    await api.updateProfile(user.token, {
      level: "Intermediate",
      equipment: ["Body Only", "Dumbbell"],
      injuries: [SPINE_INJURY],
    });
    const profile = new ProfilePage(page);
    await loginAs(user.token, "/profile");
    await profile.waitForForm();

    expect(await profile.nameText()).toBe(user.name);
    expect(await profile.emailText()).toContain(user.email);
    expect(await profile.roleText()).toContain("Пользователь");
    expect(await profile.userIdText()).toBe(`#${user.id}`);
    expect(await profile.levelText()).toContain("Средний");
    expect(await profile.equipmentText()).toContain("Собственный вес");
    expect(await profile.equipmentText()).toContain("Гантели");
    expect(await profile.injuriesText()).toContain(SPINE_INJURY);

    expect(await profile.equipmentCountValue()).toBe("2");
    expect(await profile.injuriesCountValue()).toBe("1");
    expect(await profile.isChipPressed("body-only", "equipment")).toBe("true");
    expect(await profile.isChipPressed("dumbbell", "equipment")).toBe("true");
    expect(await profile.isChipPressed("spine-позвоночник", "injuries")).toBe("true");
    expect(await profile.isChipPressed("bands", "equipment")).toBe("false");
    expect(await profile.isSaveDisabled()).toBe(true);
    await expect(profile.diffSummary).toContainText("Изменений нет");
  });

  test("частичное обновление: меняется только уровень, в PUT уходит только level", async ({ page, user, api, loginAs }) => {
    await api.updateProfile(user.token, {
      level: "Beginner",
      equipment: ["Body Only", "Dumbbell"],
      injuries: [SPINE_INJURY],
    });
    const bodies: Array<Record<string, unknown>> = [];
    page.on("request", (request) => {
      if (request.method() === "PUT" && request.url().includes("/api/users/me/profile")) {
        bodies.push(request.postDataJSON() as Record<string, unknown>);
      }
    });

    const profile = new ProfilePage(page);
    await loginAs(user.token, "/profile");
    await profile.waitForForm();

    await profile.selectLevel("Expert");
    const diff = await profile.diffText();
    expect(diff).toContain("level");
    expect(diff).not.toContain("equipment");
    expect(diff).not.toContain("injuries");
    expect(await profile.isSaveDisabled()).toBe(false);

    await profile.save();
    await expect(profile.saveSuccess).toBeVisible();
    expect(await profile.saveSuccessText()).toContain("Профиль сохранён");
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toEqual({ level: "Expert" });
    expect(await profile.levelText()).toContain("Продвинутый");
    expect(await profile.isSaveDisabled()).toBe(true);
    await expect(profile.diffSummary).toContainText("Изменений нет");

    const me = await api.me(user.token);
    expect(me).toEqual(
      expect.objectContaining({
        level: "Expert",
        equipment: ["Body Only", "Dumbbell"],
        injuries: [SPINE_INJURY],
      }),
    );
  });

  test("очистка списков: пустой список отправляется как [] и очищает оборудование и ограничения", async ({ page, user, api, loginAs }) => {
    await api.updateProfile(user.token, {
      equipment: ["Body Only", "Dumbbell"],
      injuries: [SPINE_INJURY],
    });
    const profile = new ProfilePage(page);
    await loginAs(user.token, "/profile");
    await profile.waitForForm();

    await profile.clearEquipment();
    expect(await profile.equipmentCountValue()).toBe("0");
    expect(await profile.diffText()).toContain("equipment");
    await profile.save();
    await expect(profile.saveSuccess).toBeVisible();
    expect(await profile.equipmentText()).toBe("не задан");
    let me = await api.me(user.token);
    expect(me.equipment).toEqual([]);
    expect(me.injuries).toEqual([SPINE_INJURY]);

    await profile.clearInjuries();
    expect(await profile.injuriesCountValue()).toBe("0");
    await profile.save();
    await expect(profile.saveSuccess).toBeVisible();
    expect(await profile.injuriesText()).toBe("не заданы");
    me = await api.me(user.token);
    expect(me.injuries).toEqual([]);
    expect(me.equipment).toEqual([]);
  });

  test("добавление инвентаря и ограничения через чипы и сохранение", async ({ page, user, api, loginAs }) => {
    const profile = new ProfilePage(page);
    await loginAs(user.token, "/profile");
    await profile.waitForForm();

    await profile.toggleEquipment("dumbbell");
    await profile.toggleEquipment("bands");
    await profile.toggleInjury("knee-колени");
    expect(await profile.equipmentCountValue()).toBe("2");
    expect(await profile.injuriesCountValue()).toBe("1");
    const diff = await profile.diffText();
    expect(diff).toContain("equipment");
    expect(diff).toContain("injuries");
    expect(await profile.isChipPressed("dumbbell", "equipment")).toBe("true");
    expect(await profile.isChipPressed("knee-колени", "injuries")).toBe("true");

    await profile.save();
    await expect(profile.saveSuccess).toBeVisible();
    expect(await profile.equipmentText()).toContain("Гантели");
    expect(await profile.equipmentText()).toContain("Эспандеры");
    expect(await profile.injuriesText()).toContain("Knee (Колени)");

    const me = await api.me(user.token);
    expect(me).toEqual(
      expect.objectContaining({
        equipment: expect.arrayContaining(["Dumbbell", "Bands"]),
        injuries: ["Knee (Колени)"],
      }),
    );
  });

  test("ошибка сервера при сохранении профиля отображается и не меняет данные", async ({ page, user, api, loginAs }) => {
    await page.route("**/api/users/me/profile", (route) => {
      if (route.request().method() === "PUT") {
        return route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ detail: "Некорректные параметры профиля" }),
        });
      }
      return route.continue();
    });
    const profile = new ProfilePage(page);
    await loginAs(user.token, "/profile");
    await profile.waitForForm();
    await profile.selectLevel("Expert");
    await profile.save();

    await expect(profile.saveError).toBeVisible();
    expect(await profile.saveErrorText()).toContain("Некорректные параметры профиля");
    await expect(profile.saveButton).toBeEnabled();
    const me = await api.me(user.token);
    expect(me.level).toBeNull();
    await page.unroute("**/api/users/me/profile");
  });
});
