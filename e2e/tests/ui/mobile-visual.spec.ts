import { Page } from "@playwright/test";
import { test, expect } from "../../fixtures/test";
import { CatalogPage } from "../../pages/catalog.page";
import { TEST_PASSWORD, uniqueEmail } from "../../utils/data";

async function waitForFonts(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

test.describe("UI: визуальная регрессия мобильных экранов (375×812) @visual", () => {
  test("mobile 375×812: страница входа /login", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByTestId("login-form")).toBeVisible();
    await waitForFonts(page);
    await expect(page).toHaveScreenshot("login-mobile.png", { fullPage: true });
  });

  test("mobile 375×812: каталог /catalog", async ({ page, api, loginAs }) => {
    const email = uniqueEmail("visual-mobile");
    const created = await api.post("/api/users/register", undefined, {
      name: "Визуальный тест",
      email,
      password: TEST_PASSWORD,
    });
    expect(created.status()).toBe(201);
    const token = await api.login(email, TEST_PASSWORD);
    await loginAs(token, "/catalog");
    const catalog = new CatalogPage(page);
    await expect(catalog.cards.first()).toBeVisible();
    await expect(catalog.totalText).toHaveText("Найдено упражнений: 2909");
    await waitForFonts(page);
    await expect(page).toHaveScreenshot("catalog-mobile.png", { fullPage: true });
  });
});
