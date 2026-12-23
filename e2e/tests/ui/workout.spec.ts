import { test, expect } from "../../fixtures/test";
import { HistoryPage } from "../../pages/history.page";
import { WorkoutPage } from "../../pages/workout.page";
import { ApiClient, TestUser, WorkoutDetailsOut } from "../../utils/api-client";

async function prepareWorkout(api: ApiClient, user: TestUser): Promise<WorkoutDetailsOut> {
  const generated = await api.generate(user.token);
  return api.getWorkout(user.token, generated.workout_id);
}

test.describe("UI: выполнение тренировки, оценка, пропуск, замена, таймер", () => {
  test("оценка упражнения: границы 1, 10 и перезапись на 8 (upsert), состояние сохраняется после перезагрузки", async ({ page, user, api, loginAs }) => {
    const workout = await prepareWorkout(api, user);
    const workoutPage = new WorkoutPage(page);
    const item = workout.items[0];

    await loginAs(user.token, `/workout/${workout.id}`);
    await workoutPage.waitForLoaded();
    expect(await workoutPage.activeItemId()).toBe(item.workout_item_id);
    expect(await workoutPage.activeTitle()).toBe(item.exercise.title);
    expect(await workoutPage.isRatingSubmitDisabled()).toBe(true);
    expect(await workoutPage.isPrevDisabled()).toBe(true);

    await workoutPage.rate(1);
    await expect(workoutPage.feedbackSuccess).toBeVisible();
    expect(await workoutPage.statusText()).toBe("Оценка 1 / 10");
    let details = await api.getWorkout(user.token, workout.id);
    let saved = details.items.find((entry) => entry.workout_item_id === item.workout_item_id);
    expect(saved).toEqual(expect.objectContaining({ rating: 1, is_skipped: false }));

    await workoutPage.rate(10);
    await expect(workoutPage.itemStatus).toHaveText("Оценка 10 / 10");

    await workoutPage.rate(8);
    await expect(workoutPage.itemStatus).toHaveText("Оценка 8 / 10");
    details = await api.getWorkout(user.token, workout.id);
    saved = details.items.find((entry) => entry.workout_item_id === item.workout_item_id);
    expect(saved).toEqual(expect.objectContaining({ rating: 8, is_skipped: false }));
    expect(await workoutPage.progressLabel()).toContain(`Обработано 1 из ${workout.items.length}`);

    await workoutPage.reload();
    await workoutPage.waitForLoaded();
    await workoutPage.selectSlot(1);
    await expect(workoutPage.itemStatus).toHaveText("Оценка 8 / 10");
    await expect(workoutPage.ratingSelect).toHaveValue("8");
  });

  test("пропуск упражнения (rating −1): статус, API is_skipped, отметка в истории", async ({ page, user, api, loginAs }) => {
    const workout = await prepareWorkout(api, user);
    const workoutPage = new WorkoutPage(page);
    const history = new HistoryPage(page);
    const item = workout.items[0];

    await loginAs(user.token, `/workout/${workout.id}`);
    await workoutPage.waitForLoaded();
    await workoutPage.skip();

    await expect(workoutPage.feedbackSuccess).toBeVisible();
    expect(await workoutPage.feedbackSuccessText()).toContain("пропущенное");
    expect(await workoutPage.statusText()).toBe("Пропущено");

    const details = await api.getWorkout(user.token, workout.id);
    const saved = details.items.find((entry) => entry.workout_item_id === item.workout_item_id);
    expect(saved).toEqual(expect.objectContaining({ rating: -1, is_skipped: true }));

    await workoutPage.complete();
    await workoutPage.waitForPath(/\/history$/);
    await expect(history.cards.first()).toBeVisible();
    expect(await history.cardText(workout.id)).toContain("Пропущено: 1");
    await history.toggle(workout.id);
    await expect(history.details(workout.id)).toBeVisible();
    const exercises = await history.exerciseTexts(workout.id);
    expect(exercises.some((text) => text.includes("Пропущено / заменено"))).toBe(true);
  });

  test("замена упражнения на безопасный аналог: новое название, успех, сброс оценки и повторная оценка", async ({ page, user, api, loginAs }) => {
    const workout = await prepareWorkout(api, user);
    const workoutPage = new WorkoutPage(page);
    const item = workout.items[0];

    await loginAs(user.token, `/workout/${workout.id}`);
    await workoutPage.waitForLoaded();
    const beforeTitle = await workoutPage.activeTitle();
    expect(beforeTitle).toBe(item.exercise.title);

    await workoutPage.replace();
    await expect(workoutPage.replaceSuccess).toBeVisible();
    const successText = await workoutPage.replaceSuccessText();
    expect(successText).toContain("Новое упражнение");
    const afterTitle = await workoutPage.activeTitle();
    expect(afterTitle).not.toBe(beforeTitle);

    const details = await api.getWorkout(user.token, workout.id);
    const replaced = details.items.find((entry) => entry.workout_item_id === item.workout_item_id);
    expect(replaced?.exercise.title).toBe(afterTitle);
    expect(replaced).toEqual(expect.objectContaining({ rating: -1, is_skipped: false }));

    await workoutPage.rate(9);
    await expect(workoutPage.itemStatus).toHaveText("Оценка 9 / 10");
    const afterRating = await api.getWorkout(user.token, workout.id);
    expect(afterRating.items.find((entry) => entry.workout_item_id === item.workout_item_id)).toEqual(
      expect.objectContaining({ rating: 9, is_skipped: false }),
    );
  });

  test("таймер отдыха: старт уменьшает время, пауза останавливает, продолжение и сброс к 00:45", async ({ page, user, api, loginAs }) => {
    const workout = await prepareWorkout(api, user);
    const workoutPage = new WorkoutPage(page);

    await loginAs(user.token, `/workout/${workout.id}`);
    await workoutPage.waitForLoaded();
    await expect(workoutPage.timerDisplay).toHaveText("00:45");
    expect(await workoutPage.timerStatusText()).toBe("Таймер на паузе");
    expect(await workoutPage.isTimerPauseDisabled()).toBe(true);

    await workoutPage.startTimer();
    await expect(workoutPage.timerStatus).toHaveText("Таймер идёт");
    await expect(workoutPage.timerDisplay).not.toHaveText("00:45", { timeout: 5000 });

    await workoutPage.pauseTimer();
    await expect(workoutPage.timerStatus).toHaveText("Таймер на паузе");
    expect(await workoutPage.isTimerPauseDisabled()).toBe(true);
    const pausedValue = await workoutPage.timerText();
    expect(pausedValue).not.toBe("00:45");

    await workoutPage.startTimer();
    await expect(workoutPage.timerDisplay).not.toHaveText(pausedValue, { timeout: 5000 });

    await workoutPage.resetTimer();
    await expect(workoutPage.timerDisplay).toHaveText("00:45");
    expect(await workoutPage.timerStatusText()).toBe("Таймер на паузе");
  });

  test("навигация по слотам: активное упражнение меняется, граничные кнопки disabled, XAI отображается", async ({ page, user, api, loginAs }) => {
    const workout = await prepareWorkout(api, user);
    const workoutPage = new WorkoutPage(page);
    expect(workout.items.length).toBeGreaterThanOrEqual(3);

    await loginAs(user.token, `/workout/${workout.id}`);
    await workoutPage.waitForLoaded();
    expect(await workoutPage.slotCount()).toBe(workout.items.length);
    expect(await workoutPage.slotItemIds()).toEqual(workout.items.map((item) => item.workout_item_id));
    expect(await workoutPage.activeItemId()).toBe(workout.items[0].workout_item_id);
    await expect(workoutPage.xaiBox).toContainText("Почему рекомендовано");
    expect((await workoutPage.xaiText()).length).toBeGreaterThan(15);

    await workoutPage.nextSlot();
    await expect(workoutPage.activeExercise).toHaveAttribute(
      "data-workout-item-id",
      String(workout.items[1].workout_item_id),
    );
    await expect(workoutPage.exerciseTitle).toHaveText(workout.items[1].exercise.title);
    expect(await workoutPage.progressLabel()).toContain(`слот 2 из ${workout.items.length}`);

    await workoutPage.selectSlot(3);
    await expect(workoutPage.activeExercise).toHaveAttribute(
      "data-workout-item-id",
      String(workout.items[2].workout_item_id),
    );

    await workoutPage.selectSlot(workout.items.length);
    expect(await workoutPage.isNextDisabled()).toBe(true);
    expect(await workoutPage.isPrevDisabled()).toBe(false);

    await workoutPage.prevSlot();
    await expect(workoutPage.activeExercise).toHaveAttribute(
      "data-workout-item-id",
      String(workout.items[workout.items.length - 2].workout_item_id),
    );
  });

  test("завершение тренировки после оценки → /history, карточка содержит оценку", async ({ page, user, api, loginAs }) => {
    const workout = await prepareWorkout(api, user);
    const workoutPage = new WorkoutPage(page);
    const history = new HistoryPage(page);

    await loginAs(user.token, `/workout/${workout.id}`);
    await workoutPage.waitForLoaded();
    await workoutPage.rate(7);
    await expect(workoutPage.feedbackSuccess).toBeVisible();

    await workoutPage.complete();
    await workoutPage.waitForPath(/\/history$/);
    await expect(history.cards.first()).toBeVisible();
    expect(await history.cardText(workout.id)).toContain("Оценено: 1");
    await history.toggle(workout.id);
    const exercises = await history.exerciseTexts(workout.id);
    expect(exercises.some((text) => text.includes("Оценка 7 / 10"))).toBe(true);
  });

  test("некорректный id → workout-invalid-id; несуществующий id → workout-error с повтором", async ({ page, user, loginAs }) => {
    const workoutPage = new WorkoutPage(page);

    await loginAs(user.token, "/workout/abc");
    await expect(workoutPage.invalidIdCard).toBeVisible();
    await expect(workoutPage.invalidIdCard).toContainText("Некорректная ссылка");
    await expect(workoutPage.activeExercise).toBeHidden();

    await page.goto("/workout/99999999");
    await expect(workoutPage.errorCard).toBeVisible();
    await expect(workoutPage.errorCard).toContainText("Не удалось открыть тренировку");
    await expect(workoutPage.retryButton).toBeVisible();
    await workoutPage.retry();
    await expect(workoutPage.errorCard).toBeVisible();
  });

  test("чужая тренировка: 403 и сообщение «Доступ запрещён»", async ({ page, user, api }) => {
    const workout = await prepareWorkout(api, user);
    const intruder = await api.registerUser("intruder");
    const workoutPage = new WorkoutPage(page);

    await page.addInitScript(
      ([key, value]) => window.localStorage.setItem(key, value),
      ["ai-coach.access_token", intruder.token],
    );
    await page.goto(`/workout/${workout.id}`);
    await expect(workoutPage.errorCard).toBeVisible();
    await expect(workoutPage.errorCard).toContainText("Доступ запрещён");
    await expect(workoutPage.activeExercise).toBeHidden();
  });

  test("BUG-01: после замены упражнения статус не показывает «Оценка -1 / 10»", async ({ page, user, api, loginAs }) => {
    const workout = await prepareWorkout(api, user);
    const workoutPage = new WorkoutPage(page);

    await loginAs(user.token, `/workout/${workout.id}`);
    await workoutPage.waitForLoaded();
    await workoutPage.replace();
    await expect(workoutPage.replaceSuccess).toBeVisible();

    // rating = -1 после замены — служебное значение «оценка сброшена», а не оценка -1 из 10.
    expect(await workoutPage.statusText()).toBe("Не оценено");
  });
});
