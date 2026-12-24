import { test, expect } from "../../fixtures/test";
import { HistoryPage } from "../../pages/history.page";
import { ApiClient, TestUser, WorkoutResponseOut } from "../../utils/api-client";
import { DEFAULT_GENERATE_PAYLOAD } from "../../utils/data";

async function seedTwoWorkouts(api: ApiClient, user: TestUser): Promise<{ first: WorkoutResponseOut; second: WorkoutResponseOut }> {
  const first = await api.generate(user.token, { ...DEFAULT_GENERATE_PAYLOAD, duration: 45 });
  const second = await api.generate(user.token, { ...DEFAULT_GENERATE_PAYLOAD, duration: 30 });
  expect((await api.feedback(user.token, second.plan[0].workout_item_id, 8)).status()).toBe(200);
  expect((await api.feedback(user.token, second.plan[1].workout_item_id, -1)).status()).toBe(200);
  return { first, second };
}

test.describe("UI: история тренировок и статистика", () => {
  test("пустое состояние истории для нового пользователя и переход к генератору", async ({ page, user, loginAs }) => {
    const history = new HistoryPage(page);
    await loginAs(user.token, "/history");

    await expect(history.emptyCard).toBeVisible();
    await expect(history.emptyCard).toContainText("История пока пуста");
    await expect(history.totalLabel).toHaveText("Всего: 0");
    await expect(history.statsGrid).toBeVisible();
    await expect(history.byTestId("history-stat-workouts")).toContainText("0");
    await expect(history.byTestId("history-stat-minutes")).toContainText("0");
    await expect(history.byTestId("history-stat-avg-rating")).toContainText("—");
    await expect(history.muscles).toContainText("данных по мышцам пока нет");

    await history.emptyGeneratorLink.click();
    await history.waitForPath(/\/generator$/);
    await expect(page.getByTestId("generator-page")).toBeVisible();
  });

  test("список тренировок: новые → старые, раскрытие деталей, оценки и пропуски", async ({ page, user, api, loginAs }) => {
    const { first, second } = await seedTwoWorkouts(api, user);
    const history = new HistoryPage(page);
    await loginAs(user.token, "/history");
    await history.waitForList();

    expect(await history.cardIds()).toEqual([second.workout_id, first.workout_id]);
    await expect(history.totalLabel).toHaveText("Всего: 2");
    expect(await history.cardText(second.workout_id)).toContain("Оценено: 1");
    expect(await history.cardText(second.workout_id)).toContain("Пропущено: 1");
    expect(await history.cardText(second.workout_id)).toContain("30 мин");
    expect(await history.cardText(second.workout_id)).toContain("Квадрицепсы");

    expect(await history.isExpanded(second.workout_id)).toBe("false");
    await history.toggle(second.workout_id);
    await expect(history.details(second.workout_id)).toBeVisible();
    expect(await history.isExpanded(second.workout_id)).toBe("true");
    const exercises = await history.exerciseTexts(second.workout_id);
    expect(exercises.some((text) => text.includes("Оценка 8 / 10"))).toBe(true);
    expect(exercises.some((text) => text.includes("Пропущено / заменено"))).toBe(true);
    expect(exercises.some((text) => text.includes("Без оценки"))).toBe(true);

    await history.toggle(second.workout_id);
    await expect(history.details(second.workout_id)).toBeHidden();
    expect(await history.isExpanded(second.workout_id)).toBe("false");
  });

  test("статистика за период: значения совпадают с API, смена периода отправляет period_days", async ({ page, user, api, loginAs }) => {
    await seedTwoWorkouts(api, user);
    const reference30 = await api.stats(user.token, 30);
    const reference7 = await api.stats(user.token, 7);
    expect(reference30.total_workouts).toBe(2);
    expect(reference30.total_minutes).toBe(75);
    expect(reference30.avg_rating).toBe(8);

    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/workouts/stats")) {
        requests.push(request.url());
      }
    });

    const history = new HistoryPage(page);
    await loginAs(user.token, "/history");
    await expect(history.statsGrid).toBeVisible();

    await expect(history.byTestId("history-stat-workouts")).toContainText("2");
    await expect(history.byTestId("history-stat-minutes")).toContainText("75 мин");
    await expect(history.byTestId("history-stat-avg-rating")).toContainText("8,0 / 10");
    await expect(history.byTestId("history-stat-skipped")).toContainText("1");
    await expect(history.byTestId("history-stat-feedback")).toContainText(String(reference30.feedback_count ?? 0));
    await expect(history.muscles).toContainText("Квадрицепсы");
    await expect(history.muscles).toContainText("2");
    expect(requests.some((url) => url.includes("period_days=30"))).toBe(true);

    await history.selectPeriod(7);
    await expect.poll(() => requests.some((url) => url.includes("period_days=7"))).toBe(true);
    await expect(history.statsGrid).toBeVisible();
    await expect(history.byTestId("history-stat-workouts")).toContainText(String(reference7.total_workouts));
    await expect(history.byTestId("history-stat-minutes")).toContainText(`${reference7.total_minutes} мин`);
    expect(await history.periodSelect.inputValue()).toBe("7");
  });

  test("пагинация истории: 12 тренировок → 10 на странице, переход вперёд/назад", async ({ page, user, api, loginAs }) => {
    const created: number[] = [];
    for (let index = 0; index < 12; index += 1) {
      const generated = await api.generate(user.token);
      created.push(generated.workout_id);
    }
    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/workouts/history")) {
        requests.push(request.url());
      }
    });

    const history = new HistoryPage(page);
    await loginAs(user.token, "/history");
    await history.waitForList();

    await expect(history.totalLabel).toHaveText("Всего: 12");
    expect(await history.cardCount()).toBe(10);
    await expect(history.paginationPage).toHaveText("1 / 2");
    expect(await history.isPrevDisabled()).toBe(true);
    expect(await history.isNextDisabled()).toBe(false);
    const pageOneIds = await history.cardIds();
    expect(pageOneIds).toEqual([...created].reverse().slice(0, 10));

    await history.nextPage();
    await expect(history.paginationPage).toHaveText("2 / 2");
    await expect.poll(() => history.cardCount()).toBe(2);
    expect(requests.some((url) => url.includes("skip=10"))).toBe(true);
    expect(await history.cardIds()).toEqual([...created].reverse().slice(10));
    expect(await history.isNextDisabled()).toBe(true);
    expect(await history.isPrevDisabled()).toBe(false);

    await history.prevPage();
    await expect(history.paginationPage).toHaveText("1 / 2");
    await expect.poll(() => history.cardCount()).toBe(10);
    expect(await history.isPrevDisabled()).toBe(true);
  });

  test("ошибка загрузки истории → состояние ошибки, повтор загружает список", async ({ page, user, api, loginAs }) => {
    const generated = await api.generate(user.token);
    let failedOnce = false;
    await page.route("**/api/workouts/history?**", (route) => {
      if (route.request().method() === "GET" && !failedOnce) {
        failedOnce = true;
        return route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ detail: "Внутренняя ошибка сервера" }),
        });
      }
      return route.continue();
    });
    const history = new HistoryPage(page);
    await loginAs(user.token, "/history");
    await expect(history.errorCard).toBeVisible();
    await expect(history.errorCard).toContainText("Не удалось загрузить историю");
    await expect(history.retryButton).toBeVisible();

    await history.retry();
    await history.waitForList();
    expect(await history.cardIds()).toEqual([generated.workout_id]);
  });

  test("ошибка статистики не скрывает список; повтор загружает статистику", async ({ page, user, api, loginAs }) => {
    await api.generate(user.token);
    let statsFailedOnce = false;
    await page.route("**/api/workouts/stats?**", (route) => {
      if (!statsFailedOnce) {
        statsFailedOnce = true;
        return route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ detail: "Статистика временно недоступна" }),
        });
      }
      return route.continue();
    });
    const history = new HistoryPage(page);
    await loginAs(user.token, "/history");

    await expect(history.statsError).toBeVisible();
    await expect(history.statsError).toContainText("Статистика временно недоступна");
    await history.waitForList();
    expect(await history.cardCount()).toBe(1);

    await history.retryStats();
    await expect(history.statsGrid).toBeVisible();
    await expect(history.statsError).toBeHidden();
    await expect(history.byTestId("history-stat-workouts")).toContainText("1");
  });
});
