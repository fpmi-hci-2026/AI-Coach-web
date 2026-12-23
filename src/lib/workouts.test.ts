import { describe, expect, it } from "vitest";
import type { FeedbackResult, ReplacementResponse, WorkoutDetails } from "@/lib/api/types";
import {
  applyFeedbackResult,
  applyReplacementResult,
  buildFeedbackPayload,
  extractWorkoutSummary,
  formatTimer,
  isItemCompleted,
  isItemRated,
  isValidFeedbackRating,
  mentionsExercise,
  parseFeedbackRating,
  sortWorkoutItems,
  tickTimer,
  workoutItemStatusLabel,
} from "./workouts";
import { describeHistoryExercise, getHistoryEntryStats } from "./history";

function makeItem(overrides: Partial<WorkoutDetails["items"][number]> = {}): WorkoutDetails["items"][number] {
  return {
    workout_item_id: 501,
    order: 1,
    slot_type: "Базовое (Compound)",
    is_skipped: false,
    rating: null,
    xai: "Безопасно: Spine_Load = 0.",
    exercise: {
      id: 101,
      title: "Приседания",
      desc: "Описание",
      body_part: "Quadriceps",
      equipment: "Body Only",
      level: "Beginner",
      type: "Strength",
      is_compound: 1,
    },
    ...overrides,
  };
}

describe("workouts helpers", () => {
  it("проверяет допустимые оценки feedback", () => {
    expect(isValidFeedbackRating(1)).toBe(true);
    expect(isValidFeedbackRating(10)).toBe(true);
    expect(isValidFeedbackRating(-1)).toBe(true);
    expect(isValidFeedbackRating(0)).toBe(false);
    expect(isValidFeedbackRating(11)).toBe(false);
    expect(isValidFeedbackRating(5.5)).toBe(false);
    expect(isValidFeedbackRating("8")).toBe(false);
    expect(isValidFeedbackRating(Number.NaN)).toBe(false);
  });

  it("парсит оценку из строки", () => {
    expect(parseFeedbackRating("8")).toBe(8);
    expect(parseFeedbackRating(" 10 ")).toBe(10);
    expect(parseFeedbackRating("-1")).toBe(-1);
    expect(parseFeedbackRating("0")).toBeNull();
    expect(parseFeedbackRating("11")).toBeNull();
    expect(parseFeedbackRating("abc")).toBeNull();
    expect(parseFeedbackRating("")).toBeNull();
  });

  it("собирает payload feedback и валидирует аргументы", () => {
    expect(buildFeedbackPayload(501, 8)).toEqual({
      workout_item_id: 501,
      rating: 8,
    });
    expect(
      buildFeedbackPayload(501, -1, { difficulty: "hard", comment: "  Больно  " }),
    ).toEqual({
      workout_item_id: 501,
      rating: -1,
      difficulty: "hard",
      comment: "Больно",
    });
    expect(() => buildFeedbackPayload(0, 8)).toThrow(RangeError);
    expect(() => buildFeedbackPayload(501, 0)).toThrow(RangeError);
  });

  it("применяет результат оценки и замены к элементу плана", () => {
    const item = makeItem();
    const feedback: FeedbackResult = {
      success: true,
      workout_item_id: 501,
      rating: 8,
      is_skipped: false,
      message: "Оценка сохранена",
    };
    const rated = applyFeedbackResult(item, feedback);
    expect(rated.rating).toBe(8);
    expect(rated.is_skipped).toBe(false);
    expect(isItemCompleted(rated)).toBe(true);

    const skipped = applyFeedbackResult(
      item,
      { ...feedback, rating: -1, is_skipped: true },
    );
    expect(skipped.is_skipped).toBe(true);
    expect(isItemCompleted(skipped)).toBe(true);

    const replacement: ReplacementResponse = {
      workout_item_id: 501,
      previous_exercise: {
        id: 101,
        workout_item_id: 501,
        title: "Приседания",
        desc: "Описание",
        body_part: "Quadriceps",
        equipment: "Body Only",
        level: "Beginner",
        type: "Strength",
        slot_type: "Базовое (Compound)",
        xai: "",
        safety_verified: true,
      },
      exercise: {
        id: 111,
        workout_item_id: 501,
        title: "Выпады",
        desc: "Альтернатива",
        body_part: "Quadriceps",
        equipment: "Body Only",
        level: "Beginner",
        type: "Strength",
        slot_type: "Базовое (Compound)",
        xai: "Замена: Spine_Load = 0.",
        safety_verified: true,
      },
      message: "Упражнение заменено",
    };
    const replaced = applyReplacementResult(item, replacement);
    expect(replaced.exercise.id).toBe(111);
    expect(replaced.exercise.title).toBe("Выпады");
    expect(replaced.xai).toBe("Замена: Spine_Load = 0.");
    expect(replaced.rating).toBe(-1);
    expect(replaced.is_skipped).toBe(false);
    expect(isItemCompleted(replaced)).toBe(true);
    expect(isItemRated(replaced)).toBe(false);
    expect(workoutItemStatusLabel(replaced)).toBe("Не оценено");
    expect(isItemCompleted(makeItem())).toBe(false);
  });

  it("формирует статус элемента плана: пропуск, оценка 1–10, сброс после замены", () => {
    expect(workoutItemStatusLabel(makeItem())).toBe("Не оценено");
    expect(isItemRated(makeItem())).toBe(false);

    const rated = makeItem({ rating: 8, is_skipped: false });
    expect(isItemRated(rated)).toBe(true);
    expect(workoutItemStatusLabel(rated)).toBe("Оценка 8 / 10");

    const minimalRating = makeItem({ rating: 1, is_skipped: false });
    expect(isItemRated(minimalRating)).toBe(true);
    expect(workoutItemStatusLabel(minimalRating)).toBe("Оценка 1 / 10");

    const skipped = makeItem({ rating: -1, is_skipped: true });
    expect(isItemRated(skipped)).toBe(false);
    expect(workoutItemStatusLabel(skipped)).toBe("Пропущено");

    const resetAfterReplace = makeItem({ rating: -1, is_skipped: false });
    expect(isItemRated(resetAfterReplace)).toBe(false);
    expect(workoutItemStatusLabel(resetAfterReplace)).toBe("Не оценено");
  });

  it("сортирует элементы плана по порядку", () => {
    const sorted = sortWorkoutItems([
      makeItem({ workout_item_id: 2, order: 2 }),
      makeItem({ workout_item_id: 1, order: 1 }),
      makeItem({ workout_item_id: 3, order: 3 }),
    ]);
    expect(sorted.map((item) => item.workout_item_id)).toEqual([1, 2, 3]);
  });

  it("форматирует и уменьшает таймер отдыха", () => {
    expect(formatTimer(45)).toBe("00:45");
    expect(formatTimer(125)).toBe("02:05");
    expect(formatTimer(0)).toBe("00:00");
    expect(formatTimer(-5)).toBe("00:00");
    expect(formatTimer(Number.NaN)).toBe("00:00");
    expect(tickTimer(45)).toBe(44);
    expect(tickTimer(0)).toBe(0);
    expect(tickTimer(-3)).toBe(0);
    expect(tickTimer(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it("извлекает сводку plan_data безопасно", () => {
    expect(
      extractWorkoutSummary({
        duration: 45,
        target_muscles: ["Quadriceps", "Glutes", "Quadriceps"],
        user_level_str: "Beginner",
        equipment: ["Body Only"],
        injuries: ["Spine (Позвоночник)"],
      }),
    ).toEqual({
      duration: 45,
      muscles: ["Quadriceps", "Glutes"],
      level: "Beginner",
      equipment: ["Body Only"],
      injuries: ["Spine (Позвоночник)"],
    });
    expect(extractWorkoutSummary(null)).toEqual({
      duration: null,
      muscles: [],
      level: null,
      equipment: [],
      injuries: [],
    });
    expect(
      extractWorkoutSummary({ duration: "45", target_muscles: [1, "Chest"], equipment: "Dumbbell" }),
    ).toEqual({
      duration: null,
      muscles: ["Chest"],
      level: null,
      equipment: [],
      injuries: [],
    });
  });

  it("проверяет наличие упражнения в плане", () => {
    const item = makeItem();
    expect(
      mentionsExercise(
        [
          {
            id: 101,
            workout_item_id: 501,
            title: "Приседания",
            body_part: "Quadriceps",
            equipment: "Body Only",
            level: "Beginner",
            type: "Strength",
            slot_type: "Базовое (Compound)",
            xai: "",
            safety_verified: true,
          },
        ],
        101,
      ),
    ).toBe(true);
    expect(mentionsExercise([], 101)).toBe(false);
    expect(item.order).toBe(1);
  });
});

describe("history helpers", () => {
  it("считает оценённые, пропущенные и неоценённые упражнения", () => {
    expect(
      getHistoryEntryStats({
        exercises: [
          { workout_item_id: 1, exercise_id: 1, title: "A", rating: 8, skipped: false },
          { workout_item_id: 2, exercise_id: 2, title: "B", rating: -1, skipped: true },
          { workout_item_id: 3, exercise_id: 3, title: "C", rating: null, skipped: false },
          { workout_item_id: 4, exercise_id: 4, title: "D", rating: -1, skipped: false },
        ],
      }),
    ).toEqual({ rated: 1, skipped: 2, unrated: 1 });
  });

  it("описывает статус упражнения в истории", () => {
    expect(
      describeHistoryExercise({ workout_item_id: 1, exercise_id: 1, title: "A", rating: 8, skipped: false }),
    ).toBe("Оценка 8 / 10");
    expect(
      describeHistoryExercise({ workout_item_id: 1, exercise_id: 1, title: "A", rating: -1, skipped: true }),
    ).toBe("Пропущено / заменено");
    expect(
      describeHistoryExercise({ workout_item_id: 1, exercise_id: 1, title: "A", rating: null, skipped: false }),
    ).toBe("Без оценки");
  });
});
