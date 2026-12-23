import { Page } from "@playwright/test";
import { test, expect } from "../../fixtures/test";
import { GeneratorPage } from "../../pages/generator.page";
import { ApiClient } from "../../utils/api-client";
import { TEST_PASSWORD, uniqueEmail } from "../../utils/data";

async function registerFixedUser(
  api: ApiClient,
  prefix: string,
): Promise<{ email: string; token: string }> {
  const email = uniqueEmail(prefix);
  const created = await api.post("/api/users/register", undefined, {
    name: "Визуальный тест",
    email,
    password: TEST_PASSWORD,
  });
  expect(created.status()).toBe(201);
  const token = await api.login(email, TEST_PASSWORD);
  return { email, token };
}

async function waitForFonts(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

test.describe("UI: визуальная регрессия ключевых страниц (1440×900) @visual", () => {
  test("desktop 1440×900: страница входа /login", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByTestId("login-form")).toBeVisible();
    await waitForFonts(page);
    await expect(page).toHaveScreenshot("login-desktop.png", { fullPage: true });
  });

  test("desktop 1440×900: каталог /catalog", async ({ page, api, loginAs }) => {
    const fixed = await registerFixedUser(api, "visual-catalog");
    await loginAs(fixed.token, "/catalog");
    await expect(page.getByTestId("catalog-card").first()).toBeVisible();
    await expect(page.getByTestId("catalog-total")).toHaveText("Найдено упражнений: 2909");
    await expect(page.getByTestId("catalog-page")).toHaveText("Страница 1 из 243");
    await waitForFonts(page);
    await expect(page).toHaveScreenshot("catalog-desktop.png", { fullPage: true });
  });

  test("desktop 1440×900: генератор /generator (пустое состояние)", async ({ page, api, loginAs }) => {
    const fixed = await registerFixedUser(api, "visual-generator");
    const generator = new GeneratorPage(page);
    await loginAs(fixed.token, "/generator");
    await generator.waitForReady();
    await expect(generator.emptyState).toBeVisible();
    await expect(generator.emptyState).toContainText("План появится здесь");
    await waitForFonts(page);
    await expect(page).toHaveScreenshot("generator-desktop.png", { fullPage: true });
  });

  test("desktop 1440×900: история /history (пустое состояние)", async ({ page, api, loginAs }) => {
    const fixed = await registerFixedUser(api, "visual-history");
    await loginAs(fixed.token, "/history");
    await expect(page.getByTestId("history-empty")).toBeVisible();
    await expect(page.getByTestId("history-stats")).toBeVisible();
    await waitForFonts(page);
    await expect(page).toHaveScreenshot("history-desktop.png", { fullPage: true });
  });
});
