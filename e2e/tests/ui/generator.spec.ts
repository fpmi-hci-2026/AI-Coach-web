import { test, expect } from "../../fixtures/test";
import { GeneratorPage } from "../../pages/generator.page";
import { SPINE_INJURY } from "../../utils/data";

test.describe("UI: генератор тренировки", () => {
  test("валидация: без мышц и с длительностью 29 минут — ошибки, запрос генерации не отправлен", async ({ page, user, loginAs }) => {
    const generator = new GeneratorPage(page);
    const generateRequests: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().includes("/api/workouts/generate")) {
        generateRequests.push(request.url());
      }
    });

    await loginAs(user.token, "/generator");
    await generator.waitForReady();
    await generator.setDuration(29);
    await generator.submit();

    await expect(generator.musclesError).toBeVisible();
    expect(await generator.musclesErrorText()).toContain("Выберите хотя бы одну целевую мышцу");
    await expect(generator.durationError).toBeVisible();
    expect(await generator.durationErrorText()).toContain("от 30 до 120");
    expect(generateRequests).toHaveLength(0);

    await generator.selectMuscle("quadriceps");
    await generator.setDuration(121);
    await generator.submit();
    expect(await generator.durationErrorText()).toContain("от 30 до 120");
    expect(generateRequests).toHaveLength(0);
  });

  test("режим «выбрать вручную» без инвентаря и ограничений → ошибки оборудования и ограничений", async ({ page, user, loginAs }) => {
    const generator = new GeneratorPage(page);
    await loginAs(user.token, "/generator");
    await generator.waitForReady();
    await generator.selectMuscle("quadriceps");
    await generator.chooseEquipmentMode("custom");
    // В custom-режиме по умолчанию подставляется Body Only — снимаем выбор.
    await expect(generator.equipmentChip("body-only")).toHaveAttribute("aria-pressed", "true");
    await generator.toggleEquipment("body-only");
    await generator.chooseInjuriesMode("custom");
    await generator.submit();

    await expect(generator.equipmentError).toBeVisible();
    expect(await generator.equipmentErrorText()).toContain("Выберите инвентарь");
    await expect(generator.injuriesError).toBeVisible();
    expect(await generator.injuriesErrorText()).toContain("Выберите ограничения");
  });

  test("успешная генерация: план, заминка, safety, workout_id в localStorage и API, семантика profile→null", async ({ page, user, loginAs, api }) => {
    const generator = new GeneratorPage(page);
    const generateBodies: Array<Record<string, unknown>> = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().includes("/api/workouts/generate")) {
        const body = request.postDataJSON() as Record<string, unknown>;
        generateBodies.push(body);
      }
    });

    await loginAs(user.token, "/generator");
    await generator.waitForReady();
    await expect(generator.emptyState).toBeVisible();

    const ready = await generator.selectMuscles(["quadriceps", "glutes"]);
    expect(await generator.musclesCountValue()).toBe("2");
    await ready
      .setDuration(45)
      .then((pageObject) => pageObject.selectLevel("Intermediate"))
      .then((pageObject) => pageObject.submit())
      .then((pageObject) => pageObject.waitForPlan());

    const planIds = await generator.planItemIds();
    expect(planIds.length).toBeGreaterThan(0);
    expect(await generator.planTitles()).not.toHaveLength(0);
    expect(await generator.cooldownCount()).toBeGreaterThan(0);
    await expect(generator.safetyPanel).toBeVisible();
    await expect(generator.safetyInjuries).toContainText("Ограничения не применялись");

    expect(generateBodies).toHaveLength(1);
    expect(generateBodies[0]).toEqual({
      target_muscles: ["Quadriceps", "Glutes"],
      duration: 45,
      user_level_str: "Intermediate",
      equipment: null,
      injuries: null,
    });

    const workoutId = Number((await generator.startWorkoutHref())?.split("/").pop());
    expect(workoutId).toBeGreaterThan(0);
    expect(await generator.storedLastWorkoutId()).toBe(String(workoutId));
    await expect(generator.lastWorkoutCard).toBeVisible();
    expect(await generator.lastWorkoutLinkHref()).toBe(`/workout/${workoutId}`);

    // Гибридная проверка постусловия через API.
    const details = await api.getWorkout(user.token, workoutId);
    expect(details.id).toBe(workoutId);
    expect(details.items.length).toBeGreaterThanOrEqual(planIds.length + 1);
    expect(details.plan_data).toEqual(
      expect.objectContaining({
        duration: 45,
        target_muscles: ["Quadriceps", "Glutes"],
        user_level_str: "Intermediate",
      }),
    );
  });

  test("XAI-модалка: текст объяснения, фокус на кнопке закрытия, Escape и «Понятно» закрывают, фокус возвращается", async ({ page, user, loginAs }) => {
    const generator = new GeneratorPage(page);
    await loginAs(user.token, "/generator");
    await generator.waitForReady();
    await generator.selectMuscle("quadriceps");
    await generator.submit();
    await generator.waitForPlan();

    const itemId = (await generator.planItemIds())[0];
    await generator.openXaiForPlanItem(itemId);

    await expect(generator.xaiModal).toBeVisible();
    expect((await generator.xaiText()).length).toBeGreaterThan(15);
    expect(await generator.xaiText()).toContain("Безопасно");
    expect(await generator.activeTestId()).toBe("xai-modal-close");

    await generator.pressEscape();
    await expect(generator.xaiModal).toBeHidden();
    expect(await generator.activeTestId()).toBe(`generator-plan-xai-${itemId}`);

    await generator.openXaiForPlanItem(itemId);
    await expect(generator.xaiModal).toBeVisible();
    await generator.closeXaiByOk();
    await expect(generator.xaiModal).toBeHidden();
    expect(await generator.activeTestId()).toBe(`generator-plan-xai-${itemId}`);
  });

  test("безопасность: ограничение Spine → в сводке и предупреждении, в плане API нет Spine_Load=1", async ({ page, user, loginAs, api }) => {
    const generator = new GeneratorPage(page);
    const generateBodies: Array<Record<string, unknown>> = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().includes("/api/workouts/generate")) {
        generateBodies.push(request.postDataJSON() as Record<string, unknown>);
      }
    });

    await loginAs(user.token, "/generator");
    await generator.waitForReady();
    await generator.selectMuscle("quadriceps");
    await generator.setDuration(45);
    await generator.selectLevel("Beginner");
    await generator.chooseInjuriesMode("custom");
    await generator.toggleInjury("spine-позвоночник");
    expect(await generator.injuryChip("spine-позвоночник").getAttribute("aria-pressed")).toBe("true");
    await generator.submit();
    await generator.waitForPlan();

    expect(generateBodies[0]).toEqual(
      expect.objectContaining({ injuries: [SPINE_INJURY] }),
    );
    expect(await generator.safetyInjuriesText()).toContain("Spine (Позвоночник)");
    expect(await generator.safetyFlagsText()).toContain("Spine_Load");
    const excluded = Number(await generator.safetyExcludedText());
    expect(excluded).toBeGreaterThan(0);
    await expect(generator.byTestId("generator-safety-guarantee")).toContainText("0%");

    const workoutId = Number((await generator.startWorkoutHref())?.split("/").pop());
    const details = await api.getWorkout(user.token, workoutId);
    expect(details.safety.applied_injuries).toEqual([SPINE_INJURY]);
    expect(details.safety.blocked_flags).toContain("Spine_Load");
    expect(details.items.length).toBeGreaterThan(0);
    for (const item of details.items) {
      expect(item.exercise.features?.Spine_Load, item.exercise.title).toBe(0);
    }
  });

  test("режим «Только Body Only»: в запросе equipment=[], в плане API только Body Only", async ({ page, user, loginAs, api }) => {
    const generator = new GeneratorPage(page);
    const generateBodies: Array<Record<string, unknown>> = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().includes("/api/workouts/generate")) {
        generateBodies.push(request.postDataJSON() as Record<string, unknown>);
      }
    });

    await loginAs(user.token, "/generator");
    await generator.waitForReady();
    await generator.selectMuscle("quadriceps");
    await generator.chooseEquipmentMode("body-only");
    await generator.chooseInjuriesMode("none");
    await generator.submit();
    await generator.waitForPlan();

    expect(generateBodies[0]).toEqual(expect.objectContaining({ equipment: [], injuries: [] }));
    const workoutId = Number((await generator.startWorkoutHref())?.split("/").pop());
    const details = await api.getWorkout(user.token, workoutId);
    expect(details.items.length).toBeGreaterThan(0);
    expect(details.items.every((item) => item.exercise.equipment === "Body Only")).toBe(true);
  });

  test("лимит целевых мышц: 8 выбираются, 9-я не добавляется", async ({ page, user, loginAs }) => {
    const generator = new GeneratorPage(page);
    await loginAs(user.token, "/generator");
    await generator.waitForReady();
    await generator.selectMuscles([
      "chest",
      "quadriceps",
      "glutes",
      "lats",
      "biceps",
      "triceps",
      "shoulders",
      "calves",
    ]);
    expect(await generator.musclesCountValue()).toBe("8");
    await generator.selectMuscle("neck");
    expect(await generator.musclesCountValue()).toBe("8");
    expect(await generator.isMusclePressed("neck")).toBe("false");
    expect(await generator.isMusclePressed("calves")).toBe("true");
  });

  test("сброс анкеты очищает выбранные мышцы и ошибки", async ({ page, user, loginAs }) => {
    const generator = new GeneratorPage(page);
    await loginAs(user.token, "/generator");
    await generator.waitForReady();
    await generator.selectMuscle("quadriceps");
    await generator.setDuration(20);
    await generator.submit();
    await expect(generator.durationError).toBeVisible();

    await generator.resetForm();
    expect(await generator.musclesCountValue()).toBe("0");
    await expect(generator.durationError).toBeHidden();
    await expect(generator.durationInput).toHaveValue("45");
    expect(await generator.isMusclePressed("quadriceps")).toBe("false");
  });
});
