import { test, expect } from "../../fixtures/test";
import { CatalogPage } from "../../pages/catalog.page";
import { USER_STORAGE_STATE } from "../../utils/env";

test.use({ storageState: USER_STORAGE_STATE });

test.describe("UI: каталог упражнений", () => {
  test("загрузка каталога: карточки, счётчик, номер страницы, первая страница", async ({ page, api }) => {
    const catalog = new CatalogPage(page);
    const reference = await api.exercises(undefined, { skip: 0, limit: 12 });

    await catalog.open();
    await expect(catalog.cards.first()).toBeVisible();
    expect(await catalog.cardCount()).toBe(12);
    await expect(catalog.totalText).toHaveText(`Найдено упражнений: ${reference.total}`);
    expect(await catalog.pageLabel()).toBe(`Страница 1 из ${Math.ceil((reference.total ?? 0) / 12)}`);
    expect(await catalog.isPrevDisabled()).toBe(true);
    expect(await catalog.isNextDisabled()).toBe(false);

    const titles = await catalog.cardTitles();
    expect(titles).toEqual(reference.items.map((item) => item.title));
  });

  test("поиск по названию: результаты содержат запрос, страница сброшена на 1", async ({ page }) => {
    const catalog = new CatalogPage(page);
    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/exercises?")) {
        requests.push(request.url());
      }
    });

    const opened = await catalog.open();
    await expect(opened.cards.first()).toBeVisible();
    await opened.nextPage();
    await expect(opened.pageText).toHaveText("Страница 2 из 243");

    await opened.search("press");
    await expect(catalog.cards.first()).toBeVisible();
    const titles = await catalog.cardTitles();
    expect(titles.length).toBeGreaterThan(0);
    expect(titles.length).toBeLessThanOrEqual(12);
    for (const title of titles) {
      expect(title.toLowerCase()).toContain("press");
    }
    await expect(catalog.pageText).toContainText("Страница 1 ");
    await expect(catalog.totalText).not.toHaveText("Найдено упражнений: 2909");
    expect(requests.some((url) => url.includes("q=press") && url.includes("skip=0"))).toBe(true);
  });

  test("фильтры по мышце, инвентарю и уровню: параметры запроса и результаты совпадают с API", async ({ page, api }) => {
    const catalog = new CatalogPage(page);
    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/exercises?")) {
        requests.push(request.url());
      }
    });

    const expected = await api.exercises(undefined, {
      body_part: "Quadriceps",
      equipment: "Body Only",
      level: "Beginner",
      limit: 12,
    });

    await catalog.open();
    await expect(catalog.filter("body_part")).toBeEnabled();
    await catalog.selectFilter("body_part", "Quadriceps");
    await catalog.selectFilter("equipment", "Body Only");
    await catalog.selectFilter("level", "Beginner");

    await expect(catalog.totalText).toHaveText(`Найдено упражнений: ${expected.total}`);
    await expect(catalog.cards.first()).toBeVisible();
    const lastRequest = requests[requests.length - 1];
    expect(lastRequest).toContain("body_part=Quadriceps");
    expect(lastRequest).toContain("equipment=Body+Only");
    expect(lastRequest).toContain("level=Beginner");
    expect(lastRequest).toContain("skip=0");

    const titles = await catalog.cardTitles();
    expect(titles).toEqual(expected.items.map((item) => item.title));
    for (const title of titles) {
      expect(title.length).toBeGreaterThan(0);
    }
  });

  test("сброс фильтров возвращает исходный список и очищает контролы", async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.open();
    await expect(catalog.cards.first()).toBeVisible();

    const filtered = await (await (await catalog.open()).search("press")).selectFilter("level", "Beginner");
    await expect(filtered.cards.first()).toBeVisible();
    await expect(filtered.totalText).not.toHaveText("Найдено упражнений: 2909");

    await filtered.resetFilters();
    await expect(catalog.totalText).toHaveText("Найдено упражнений: 2909");
    expect(await catalog.searchValue()).toBe("");
    expect(await catalog.selectedValue("body_part")).toBe("");
    expect(await catalog.selectedValue("equipment")).toBe("");
    expect(await catalog.selectedValue("level")).toBe("");
    expect(await catalog.selectedValue("type")).toBe("");
    expect(await catalog.pageLabel()).toBe("Страница 1 из 243");
  });

  test("пагинация: вперёд/назад меняет страницу и карточки, граничные состояния кнопок", async ({ page }) => {
    const catalog = new CatalogPage(page);
    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/exercises?")) {
        requests.push(request.url());
      }
    });

    await catalog.open();
    await expect(catalog.cards.first()).toBeVisible();
    const firstPageTitles = await catalog.cardTitles();
    expect(await catalog.isPrevDisabled()).toBe(true);

    await catalog.nextPage();
    await expect(catalog.pageText).toHaveText("Страница 2 из 243");
    await expect(catalog.cards.first()).toBeVisible();
    expect(requests.some((url) => url.includes("skip=12"))).toBe(true);
    const secondPageTitles = await catalog.cardTitles();
    expect(secondPageTitles).not.toEqual(firstPageTitles);
    expect(secondPageTitles.some((title) => firstPageTitles.includes(title))).toBe(false);
    expect(await catalog.isPrevDisabled()).toBe(false);

    await catalog.prevPage();
    await expect(catalog.pageText).toHaveText("Страница 1 из 243");
    await expect(catalog.cards.first()).toBeVisible();
    expect(await catalog.cardTitles()).toEqual(firstPageTitles);
    expect(await catalog.isPrevDisabled()).toBe(true);
  });

  test("пустое состояние: нет результатов → сообщение и сброс фильтров", async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.open();
    await expect(catalog.cards.first()).toBeVisible();

    await catalog.search("zzzz-no-such-exercise-zzzz");
    await expect(catalog.emptyCard).toBeVisible();
    await expect(catalog.emptyCard).toContainText("Ничего не найдено");
    await expect(catalog.totalText).toHaveText("Найдено упражнений: 0");
    expect(await catalog.cardCount()).toBe(0);

    await catalog.clickEmptyReset();
    await expect(catalog.cards.first()).toBeVisible();
    await expect(catalog.totalText).toHaveText("Найдено упражнений: 2909");
    expect(await catalog.searchValue()).toBe("");
  });

  test("состояние загрузки: во время ответа API виден индикатор, затем карточки", async ({ page }) => {
    const catalog = new CatalogPage(page);
    await page.route("**/api/exercises?**", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 800));
      await route.continue();
    });
    await catalog.open();
    await expect(catalog.loading).toBeVisible();
    await expect(catalog.cards.first()).toBeVisible();
    await expect(catalog.loading).toBeHidden();
    await page.unroute("**/api/exercises?**");
  });

  test("ошибка сервера 500: состояние ошибки и повторная загрузка по кнопке", async ({ page }) => {
    const catalog = new CatalogPage(page);
    let failedOnce = false;
    await page.route("**/api/exercises?**", (route) => {
      if (!failedOnce) {
        failedOnce = true;
        return route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ detail: "Внутренняя ошибка сервера" }),
        });
      }
      return route.continue();
    });
    await catalog.open();
    await expect(catalog.errorCard).toBeVisible();
    await expect(catalog.errorCard).toContainText("Не удалось загрузить каталог");
    await expect(catalog.retryButton).toBeVisible();

    await catalog.retry();
    await expect(catalog.cards.first()).toBeVisible();
    await expect(catalog.errorCard).toBeHidden();
    await expect(catalog.totalText).toHaveText("Найдено упражнений: 2909");
  });
});
