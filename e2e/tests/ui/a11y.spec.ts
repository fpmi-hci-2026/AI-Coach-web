import AxeBuilder from "@axe-core/playwright";
import { Page } from "@playwright/test";
import { test, expect } from "../../fixtures/test";
import { AdminPage, AdminTab } from "../../pages/admin.page";
import { GeneratorPage } from "../../pages/generator.page";
import { USER_EMAIL, USER_PASSWORD } from "../../utils/env";

async function expectNoSeriousViolations(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const blocking = results.violations
    .filter((violation) => violation.impact === "critical" || violation.impact === "serious")
    .map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes.map((node) => node.target.join(" ")),
    }));
  expect(
    blocking,
    `${label}: серьезные нарушения доступности (${blocking.map((item) => item.id).join(", ")})`,
  ).toEqual([]);
}

test.describe("UI: доступность (axe-core) и клавиатурная навигация", () => {
  test("axe: публичные страницы /, /login, /register — без critical/serious нарушений @a11y", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("home-start-link")).toBeVisible();
    await expectNoSeriousViolations(page, "лендинг /");

    await page.goto("/login");
    await expect(page.getByTestId("login-form")).toBeVisible();
    await expectNoSeriousViolations(page, "вход /login");

    await page.goto("/register");
    await expect(page.getByTestId("register-form")).toBeVisible();
    await expectNoSeriousViolations(page, "регистрация /register");
  });

  test("axe: /catalog и /generator — без critical/serious нарушений (BUG-02 для /generator) @a11y", async ({ page, user, loginAs }) => {
    await loginAs(user.token, "/catalog");
    await expect(page.getByTestId("catalog-list")).toBeVisible();
    await expectNoSeriousViolations(page, "каталог /catalog");

    const generator = new GeneratorPage(page);
    await (await generator.open()).waitForReady();
    await expect(generator.emptyState).toBeVisible();
    await expectNoSeriousViolations(page, "генератор /generator");
  });

  test("axe: /history и /profile — без critical/serious нарушений @a11y", async ({ page, user, loginAs, api }) => {
    await api.generate(user.token);
    await loginAs(user.token, "/history");
    await expect(page.getByTestId("history-stats")).toBeVisible();
    await expect(page.getByTestId("history-list")).toBeVisible();
    await expectNoSeriousViolations(page, "история /history");

    await page.goto("/profile");
    await expect(page.getByTestId("profile-save")).toBeVisible();
    await expectNoSeriousViolations(page, "профиль /profile");
  });

  test("axe: /assistant — без critical/serious нарушений (BUG-03) @a11y", async ({ page, user, loginAs }) => {
    await loginAs(user.token, "/assistant");
    await expect(page.getByTestId("assistant-quickstart")).toBeVisible();
    await expectNoSeriousViolations(page, "ИИ-помощник /assistant");
  });

  test("axe: все вкладки /admin — без critical/serious нарушений (BUG-03) @a11y", async ({ page, api, adminToken, loginAs }) => {
    test.setTimeout(120_000);
    // Наполняем аудит действием, чтобы вкладка не была пустой.
    await api.generate((await api.registerUser("axe-admin-fill")).token);
    const listPrefixes: Record<AdminTab, string> = {
      overview: "admin-overview",
      injuries: "admin-injury",
      equipment: "admin-equipment",
      words: "admin-word",
      settings: "admin-settings",
      users: "admin-users",
      exercises: "admin-exercises",
      audit: "admin-audit",
    };
    const admin = new AdminPage(page);
    await loginAs(adminToken, "/admin");
    await admin.waitForOverview();
    await expectNoSeriousViolations(page, "админка: обзор");

    const tabs: AdminTab[] = ["injuries", "equipment", "words", "settings", "users", "exercises", "audit"];
    for (const tab of tabs) {
      await admin.openTab(tab);
      const prefix = listPrefixes[tab];
      const content = page.locator(
        `[data-testid="${prefix}-list"], [data-testid="${prefix}-empty"]`,
      );
      await expect(content.first()).toBeVisible();
      await expectNoSeriousViolations(page, `админка: вкладка ${tab}`);
    }
  });

  test("клавиатурная навигация формы входа: Tab до полей, Enter отправляет форму", async ({ page }) => {
    test.skip(!USER_PASSWORD, "USER_PASSWORD не задан в окружении");
    await page.goto("/login");

    let reachedEmail = false;
    for (let index = 0; index < 10; index += 1) {
      await page.keyboard.press("Tab");
      const activeTestId = await page.evaluate(() => document.activeElement?.getAttribute("data-testid"));
      if (activeTestId === "login-email") {
        reachedEmail = true;
        break;
      }
    }
    expect(reachedEmail, "поле e-mail должно быть достижимо клавишей Tab").toBe(true);
    await page.keyboard.type(USER_EMAIL);
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.getAttribute("data-testid"))).toBe("login-password");
    await page.keyboard.type(USER_PASSWORD);
    await page.keyboard.press("Enter");

    await page.waitForURL(/\/catalog$/);
    await expect(page.getByTestId("catalog-list")).toBeVisible();
  });

  test("skip-link: первый Tab на защищённой странице фокусирует ссылку и переводит к основному содержимому", async ({ page, user, loginAs }) => {
    await loginAs(user.token, "/catalog");
    await expect(page.getByTestId("catalog-list")).toBeVisible();

    await page.keyboard.press("Tab");
    const activeText = await page.evaluate(() => (document.activeElement?.textContent ?? "").trim());
    expect(activeText).toContain("Перейти к основному содержимому");
    await page.keyboard.press("Enter");
    await expect.poll(() => new URL(page.url()).hash).toBe("#main-content");
  });
});
