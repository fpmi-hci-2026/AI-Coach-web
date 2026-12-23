import { test, expect } from "../../fixtures/test";
import { GeneratorPage } from "../../pages/generator.page";

test.describe("UI: состояния загрузки и ошибок сервера (route interception)", () => {
  test("генератор: ошибка загрузки справочников → сообщение и успешный повтор", async ({ page, user, loginAs }) => {
    let formDataCalls = 0;
    await page.route("**/api/workouts/form-data", (route) => {
      formDataCalls += 1;
      if (formDataCalls === 1) {
        return route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ detail: "База пуста" }),
        });
      }
      return route.continue();
    });

    const generator = new GeneratorPage(page);
    await loginAs(user.token, "/generator");
    await expect(generator.metaError).toBeVisible();
    await expect(generator.metaError).toContainText("Справочники недоступны");
    await expect(generator.submitButton).toBeDisabled();
    await expect(generator.emptyState).toBeVisible();

    await generator.metaRetry.click();
    await expect(generator.metaError).toBeHidden();
    await expect(generator.submitButton).toBeEnabled();
    await expect(generator.muscleChip("quadriceps")).toBeVisible();
    expect(formDataCalls).toBeGreaterThanOrEqual(2);
    await page.unroute("**/api/workouts/form-data");
  });

  test("генератор: ошибка 500 при генерации → generator-error, кнопка снова активна", async ({ page, user, loginAs }) => {
    await page.route("**/api/workouts/generate", (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ detail: "Внутренняя ошибка сервера" }),
      }),
    );
    const generator = new GeneratorPage(page);
    await loginAs(user.token, "/generator");
    await generator.waitForReady();
    await generator.selectMuscle("quadriceps");
    await generator.submit();

    await expect(generator.generateError).toBeVisible();
    expect(await generator.generateErrorText()).toContain("Внутренняя ошибка сервера");
    await expect(generator.submitButton).toBeEnabled();
    await expect(generator.emptyState).toBeVisible();
    await expect(generator.plan).toHaveCount(0);
    await page.unroute("**/api/workouts/generate");
  });

  test("генератор: ошибка 422 от API отображается в generator-error", async ({ page, user, loginAs }) => {
    await page.route("**/api/workouts/generate", (route) =>
      route.fulfill({
        status: 422,
        contentType: "application/json",
        body: JSON.stringify({
          detail: [{ loc: ["body", "duration"], msg: "Input should be greater than or equal to 30", type: "greater_than_equal" }],
        }),
      }),
    );
    const generator = new GeneratorPage(page);
    await loginAs(user.token, "/generator");
    await generator.waitForReady();
    await generator.selectMuscle("quadriceps");
    await generator.submit();

    await expect(generator.generateError).toContainText("greater than or equal to 30");
    await expect(generator.submitButton).toBeEnabled();
    await page.unroute("**/api/workouts/generate");
  });

  test("каталог: ошибка справочников фильтров показывает предупреждение, поиск продолжает работать", async ({ page, user, loginAs }) => {
    await page.route("**/api/workouts/form-data", (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ detail: "Справочники недоступны" }),
      }),
    );
    await loginAs(user.token, "/catalog");
    await expect(page.getByTestId("catalog-meta-warning")).toBeVisible();
    await expect(page.getByTestId("catalog-list")).toBeVisible();

    await page.getByTestId("catalog-search").fill("press");
    await page.getByTestId("catalog-search-submit").click();
    await expect(page.getByTestId("catalog-card").first()).toBeVisible();
    const titles = await page.getByTestId("catalog-card").locator("h3").allInnerTexts();
    expect(titles.length).toBeGreaterThan(0);
    expect(titles.every((title) => title.toLowerCase().includes("press"))).toBe(true);
    await page.unroute("**/api/workouts/form-data");
  });
});
