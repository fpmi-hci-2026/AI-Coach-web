import { test, expect } from "../../fixtures/test";
import { AdminPage } from "../../pages/admin.page";
import { AppShell } from "../../pages/app-shell.page";
import { ADMIN_STORAGE_STATE } from "../../utils/env";
import { uniqueTag } from "../../utils/data";
import { withLock } from "../../utils/lock";

test.use({ storageState: ADMIN_STORAGE_STATE });

test.describe("UI: администрирование и разграничение прав", () => {
  test("обзор и вкладки: статистика загружается, вкладки переключаются мышью и клавиатурой", async ({ page }) => {
    const admin = new AdminPage(page);
    await admin.open();
    await admin.waitForOverview();
    await expect(admin.overviewStat("exercises")).toContainText("2909");
    await expect(admin.overviewStat("active-settings")).toContainText("1");

    await admin.open();
    await admin.openTab("injuries");
    await expect.poll(() => admin.selectedTabTestId()).toBe("admin-tab-injuries");
    await expect(admin.panel("injuries")).toBeVisible();

    await admin.focusTab("injuries");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => admin.selectedTabTestId()).toBe("admin-tab-equipment");
    await expect.poll(() => admin.focusedTestId()).toBe("admin-tab-equipment");

    await page.keyboard.press("End");
    await expect.poll(() => admin.selectedTabTestId()).toBe("admin-tab-audit");
    await expect.poll(() => admin.focusedTestId()).toBe("admin-tab-audit");

    await page.keyboard.press("Home");
    await expect.poll(() => admin.selectedTabTestId()).toBe("admin-tab-overview");
    await expect.poll(() => admin.focusedTestId()).toBe("admin-tab-overview");

    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => admin.selectedTabTestId()).toBe("admin-tab-audit");
  });

  test("CRUD ограничения через UI: создание → отображение → редактирование → удаление → повторный DELETE 404", async ({ page, api, adminToken }) => {
    const admin = new AdminPage(page);
    const name = uniqueTag("ui-injury");
    const updatedName = `${name}-upd`;
    let createdId: number | null = null;

    try {
      await (await admin.open()).openTab("injuries");
      await admin.createReference("admin-injury", name, "Spine_Load");
      await expect(admin.referenceSuccess("admin-injury")).toContainText("создана");
      await expect.poll(() => admin.referenceIdByName("admin-injury", name)).not.toBeNull();
      createdId = await admin.referenceIdByName("admin-injury", name);
      const id = createdId as number;

      await expect(admin.referenceRow("admin-injury", id)).toContainText(name);
      await expect(admin.referenceRow("admin-injury", id)).toContainText("Spine_Load");
      const list = await api.adminListInjuries(adminToken);
      expect(list.items.some((item) => item.id === id && item.name === name)).toBe(true);

      await admin.startEditReference("admin-injury", id);
      await expect(admin.referenceNameInput("admin-injury")).toHaveValue(name);
      await admin.fillReference("admin-injury", updatedName, "Spine_Load");
      await admin.submitReference("admin-injury");
      await expect(admin.referenceSuccess("admin-injury")).toContainText("обновлена");
      await expect.poll(() => admin.referenceRowText("admin-injury", id)).toContain(updatedName);

      const card = await api.get(`/api/admin/injuries/${id}`, adminToken);
      expect(card.status()).toBe(200);
      expect(await card.json()).toEqual(expect.objectContaining({ id, name: updatedName, word: "Spine_Load" }));

      await admin.deleteReference("admin-injury", id);
      await expect(admin.referenceSuccess("admin-injury")).toContainText("удалена");
      await expect(admin.referenceRow("admin-injury", id)).toHaveCount(0);
      expect((await api.get(`/api/admin/injuries/${id}`, adminToken)).status()).toBe(404);
      expect((await api.adminDeleteInjury(adminToken, id)).status()).toBe(404);
      createdId = null;
    } finally {
      if (createdId !== null) {
        await api.adminDeleteInjury(adminToken, createdId).catch(() => undefined);
      }
    }
  });

  test("валидация ограничения: пустые поля не отправляют запрос, дубликат названия → 409 в UI", async ({ page }) => {
    const admin = new AdminPage(page);
    const posts: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().includes("/api/admin/injuries")) {
        posts.push(request.url());
      }
    });
    await admin.open();
    await admin.openTab("injuries");
    await admin.submitReference("admin-injury");

    await expect.poll(() => admin.referenceFieldError("admin-injury", "name")).toContain("Укажите название");
    await expect.poll(() => admin.referenceFieldError("admin-injury", "word")).toContain("Укажите слово/флаг");
    expect(posts).toHaveLength(0);

    await admin.createReference("admin-injury", "Knee (Колени)", "Knee_Load");
    await expect(admin.referenceError("admin-injury")).toBeVisible();
    expect(await admin.referenceErrorText("admin-injury")).toContain("уже существует");
    expect(posts).toHaveLength(1);
  });

  test("разграничение прав: пользователь не открывает /admin по прямому URL, admin API не вызываются", async ({ page, user, loginAs }) => {
    const admin = new AdminPage(page);
    const shell = new AppShell(page);
    const adminRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/admin/")) {
        adminRequests.push(request.url());
      }
    });

    await loginAs(user.token, "/admin");
    await expect(page.getByTestId("auth-forbidden")).toBeVisible();
    await expect(page.getByTestId("auth-forbidden")).toContainText("Доступ запрещён (403)");
    await expect(page.getByTestId("forbidden-home-link")).toBeVisible();
    await expect(admin.byTestId("admin-page")).toHaveCount(0);
    await expect(shell.desktopNav("admin")).toHaveCount(0);
    await expect(shell.headerAdminLink).toHaveCount(0);
    expect(adminRequests).toHaveLength(0);

    await page.getByTestId("forbidden-home-link").click();
    await page.waitForURL(/\/catalog$/);
    await expect(page.getByTestId("catalog-list")).toBeVisible();
  });

  test("веса модели: валидация −0.1 и 1.1 без запроса, создание неактивного профиля и удаление", async ({ page, api, adminToken }) => {
    const admin = new AdminPage(page);
    const name = uniqueTag("ui-weights");
    const posts: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().includes("/api/admin/settings")) {
        posts.push(request.url());
      }
    });
    let createdId: number | null = null;

    try {
      await admin.open();
      await admin.openTab("settings");
      await expect(admin.settingsActiveCount).toHaveText("1");

      await admin.fillSettings({
        name,
        weight_body: "-0.1",
        weight_equip: "1.1",
        weight_level: "0.5",
        is_active: false,
      });
      await admin.submitSettings();
      await expect.poll(() => admin.weightFieldError("weight_body")).toContain("от 0 до 1");
      await expect.poll(() => admin.weightFieldError("weight_equip")).toContain("от 0 до 1");
      expect(posts).toHaveLength(0);

      await admin.fillSettings({
        name,
        weight_body: "0.7",
        weight_equip: "0.2",
        weight_level: "0.5",
        is_active: false,
      });
      await admin.submitSettings();
      await expect(admin.settingsSuccess).toContainText("создан");
      await expect.poll(() => admin.settingsIdByName(name)).not.toBeNull();
      createdId = await admin.settingsIdByName(name);
      const id = createdId as number;

      await expect(admin.settingsRow(id)).toContainText(name);
      await expect(admin.settingsRow(id)).toContainText("Неактивен");
      await expect(admin.settingsActiveCount).toHaveText("1");
      expect(await admin.activeBadges().count()).toBe(1);

      const list = await api.adminListSettings(adminToken);
      expect(list.items.find((item) => item.id === id)).toEqual(
        expect.objectContaining({ name, is_active: false, weight_body: 0.7, weight_equip: 0.2, weight_level: 0.5 }),
      );

      await admin.deleteSetting(id);
      await expect(admin.settingsActionSuccess).toContainText("удалён");
      await expect(admin.settingsRow(id)).toHaveCount(0);
      expect((await api.adminDeleteSetting(adminToken, id)).status()).toBe(404);
      createdId = null;
    } finally {
      if (createdId !== null) {
        await api.adminDeleteSetting(adminToken, createdId).catch(() => undefined);
      }
    }
  });

  test("веса модели: активный профиль нельзя удалить или деактивировать (409 в UI), инвариант сохраняется", async ({ page }) => {
    await withLock("admin-settings", async () => {
      const admin = new AdminPage(page);
      await admin.open();
      await admin.openTab("settings");
      await expect(admin.activeBadges()).toHaveCount(1);
      const activeIds = await admin.activeBadgeIds();
      const activeId = activeIds[0];

      await admin.deleteSetting(activeId);
      await expect(admin.settingsActionError).toBeVisible();
      expect(await admin.settingsActionErrorText()).toContain("Нельзя удалить активный профиль");
      await expect(admin.activeBadges()).toHaveCount(1);

      await admin.toggleSetting(activeId);
      await expect(admin.settingsActionError).toBeVisible();
      expect(await admin.settingsActionErrorText()).toContain("Нельзя деактивировать активный профиль");
      await expect(admin.settingsActiveCount).toHaveText("1");
      await expect(admin.activeBadges()).toHaveCount(1);
      await expect(admin.settingsInvariant).toContainText("соблюдён");
    });
  });

  test("слова сложности: валидация, создание, редактирование и удаление через UI", async ({ page, api, adminToken }) => {
    const admin = new AdminPage(page);
    const word = uniqueTag("tempo").replace(/_/g, "-");
    let createdId: number | null = null;

    try {
      await admin.open();
      await admin.openTab("words");
      await admin.submitWord();
      await expect.poll(() => admin.wordFieldError("word")).toContain("Укажите слово");
      await expect.poll(() => admin.wordFieldError("mod")).toContain("Укажите число");

      await admin.createWord(word, "0.7");
      await expect(admin.wordSuccess).toContainText("создано");
      await expect.poll(() => admin.wordIdByText(word)).not.toBeNull();
      createdId = await admin.wordIdByText(word);
      const id = createdId as number;
      await expect(admin.wordRow(id)).toContainText(word);
      await expect(admin.wordRow(id)).toContainText("0.7");

      await admin.startEditWord(id);
      await expect(admin.wordWordInput).toHaveValue(word);
      await admin.fillWord(word, "0.9");
      await admin.submitWord();
      await expect(admin.wordSuccess).toContainText("обновлено");
      await expect.poll(() => admin.wordRowText(id)).toContain("0.9");

      const list = await api.adminListWords(adminToken);
      expect(list.items.find((item) => item.id === id)).toEqual(
        expect.objectContaining({ word, difficulty_mod: 0.9 }),
      );

      await admin.deleteWord(id);
      await expect(admin.wordSuccess).toContainText("удалено");
      await expect(admin.wordRow(id)).toHaveCount(0);
      createdId = null;
    } finally {
      if (createdId !== null) {
        await api.adminDeleteWord(adminToken, createdId).catch(() => undefined);
      }
    }
  });

  test("инвентарь: используемый Body Only удалить нельзя (409 в UI); новый инвентарь создаётся и удаляется", async ({ page, api, adminToken }) => {
    const admin = new AdminPage(page);
    const name = uniqueTag("ui-equip");
    let createdId: number | null = null;

    try {
      await admin.open();
      await admin.openTab("equipment");
      await expect.poll(() => admin.referenceIdByName("admin-equipment", "Body Only")).not.toBeNull();
      const bodyOnlyId = (await admin.referenceIdByName("admin-equipment", "Body Only")) as number;
      await admin.deleteReference("admin-equipment", bodyOnlyId);
      await expect(admin.referenceError("admin-equipment")).toBeVisible();
      expect(await admin.referenceErrorText("admin-equipment")).toContain("используется");
      await expect(admin.referenceRow("admin-equipment", bodyOnlyId)).toBeVisible();

      await admin.createReference("admin-equipment", name, name);
      await expect(admin.referenceSuccess("admin-equipment")).toContainText("создана");
      await expect.poll(() => admin.referenceIdByName("admin-equipment", name)).not.toBeNull();
      createdId = await admin.referenceIdByName("admin-equipment", name);
      const id = createdId as number;
      await expect(admin.referenceRow("admin-equipment", id)).toContainText(name);

      await admin.deleteReference("admin-equipment", id);
      await expect(admin.referenceSuccess("admin-equipment")).toContainText("удалена");
      await expect(admin.referenceRow("admin-equipment", id)).toHaveCount(0);
      createdId = null;
    } finally {
      if (createdId !== null) {
        await api.adminDeleteEquipment(adminToken, createdId).catch(() => undefined);
      }
    }
  });

  test("пользователи: смена роли user → admin → user через UI с проверкой API", async ({ page, api, adminToken }) => {
    const admin = new AdminPage(page);
    const target = await api.registerUser("role-ui");
    let foundId: number | null = null;

    try {
      await admin.open();
      await admin.openTab("users");
      await expect(admin.userRows().first()).toBeVisible();

      // Список упорядочен по id (новые пользователи в конце), а параллельные тесты создают
      // пользователей постоянно, поэтому число страниц берём из API с запасом.
      const firstPage = await api.adminListUsers(adminToken, 0, 1);
      const maxAttempts = Math.ceil((firstPage.total ?? 0) / 10) + 10;
      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        foundId = await admin.userIdByEmail(target.email);
        if (foundId !== null) {
          break;
        }
        if (await admin.usersNextButton.isDisabled()) {
          break;
        }
        const previousPage = await admin.usersPageText();
        const previousFirstRow = await admin.userRows().first().getAttribute("data-testid");
        await admin.usersNextPage();
        await expect.poll(() => admin.usersPageText()).not.toBe(previousPage);
        await expect
          .poll(() => admin.userRows().first().getAttribute("data-testid"))
          .not.toBe(previousFirstRow);
      }
      expect(foundId, "созданный пользователь должен быть найден в списке").not.toBeNull();
      const id = foundId as number;
      await expect(admin.userCurrentRole(id)).toContainText("Пользователь");

      await admin.changeUserRole(id, "admin");
      await expect(admin.usersSuccess).toBeVisible();
      expect(await admin.usersSuccessText()).toContain("Администратор");
      await expect(admin.userCurrentRole(id)).toContainText("Администратор");
      let card = await api.get(`/api/admin/users/${id}`, adminToken);
      expect(((await card.json()) as { role: string }).role).toBe("admin");

      await admin.changeUserRole(id, "user");
      await expect(admin.usersSuccess).toBeVisible();
      await expect(admin.userCurrentRole(id)).toContainText("Пользователь");
      card = await api.get(`/api/admin/users/${id}`, adminToken);
      expect(((await card.json()) as { role: string }).role).toBe("user");
    } finally {
      if (foundId !== null) {
        await api.adminUpdateUserRole(adminToken, foundId, "user").catch(() => undefined);
      }
    }
  });

  test("упражнения: карточка с признаками, закрытие и пагинация каталога админки", async ({ page, api, adminToken }) => {
    const admin = new AdminPage(page);
    const reference = await api.adminListExercises(adminToken, 0, 10);
    const first = reference.items[0];

    await admin.open();
    await admin.openTab("exercises");
    await expect(admin.exerciseRows().first()).toBeVisible();
    const firstRowTestId = await admin.exerciseRows().first().getAttribute("data-testid");
    const firstRowId = Number((firstRowTestId ?? "").split("-").pop());
    expect(firstRowId).toBe(first.id);

    await admin.openExercise(firstRowId);
    await expect(admin.exerciseDetail).toBeVisible();
    await expect(admin.exerciseDetailTitle).toHaveText(first.title);
    const features = await admin.exerciseDetailFeaturesText();
    expect(features).toContain("features");
    expect(features).toContain("Spine_Load");
    await expect(admin.exerciseDetail).toContainText("ID упражнения");

    await admin.closeExercise();
    await expect(admin.exerciseDetail).toHaveCount(0);
    await expect(page.getByTestId("admin-exercise-detail-empty")).toBeVisible();

    await expect(admin.exercisesPageLabel).toHaveText("1 / 291");
    await admin.exercisesNextPage();
    await expect(admin.exercisesPageLabel).toHaveText("2 / 291");
    await expect(admin.exerciseRows().first()).toBeVisible();
    const secondRowTestId = await admin.exerciseRows().first().getAttribute("data-testid");
    expect(Number((secondRowTestId ?? "").split("-").pop())).not.toBe(firstRowId);
  });

  test("аудит: валидация ID пользователя, фильтр по статусу, сброс фильтров и payload", async ({ page }) => {
    const admin = new AdminPage(page);
    await admin.open();
    await admin.openTab("audit");
    await expect(admin.auditRows().first()).toBeVisible();

    await admin.applyAuditFilters({ user_id: "abc" });
    await expect(admin.auditFilterError).toBeVisible();
    expect(await admin.auditFilterErrorText()).toContain("положительным целым числом");

    await admin.applyAuditFilters({ action: "", user_id: "", status: "success" });
    await expect(admin.auditFilterError).toBeHidden();
    await expect
      .poll(async () => {
        const rows = await admin.auditRowTexts();
        return rows.length > 0 && rows.every((row) => row.toLowerCase().includes("success"));
      })
      .toBe(true);
    const rows = await admin.auditRowTexts();
    expect(rows[0]).toContain("Payload");

    await admin.resetAuditFilters();
    await expect(admin.auditActionInput).toHaveValue("");
    await expect(admin.auditUserInput).toHaveValue("");
    await expect(admin.auditStatusSelect).toHaveValue("");
    await expect(admin.auditRows().first()).toBeVisible();
    await expect(page.getByTestId("admin-audit-page")).toHaveText(/^1(\s*\/\s*\d+)?$/);
  });
});
