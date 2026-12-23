import type {
  FeedbackCreate,
  FeedbackDifficulty,
  FeedbackResult,
  ReplacementResponse,
  WorkoutDetails,
  WorkoutExercise,
} from "@/lib/api/types";
import { uniqueStrings } from "@/lib/selection";

export const RATING_MIN = 1;
export const RATING_MAX = 10;
export const SKIP_RATING = -1;
export const RATING_CHOICES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export const DEFAULT_REST_SECONDS = 45;

export type WorkoutDetailItem = WorkoutDetails["items"][number];

/** Допустимая оценка feedback: целое 1..10 или -1 (пропуск/замена). 0 запрещён. */
export function isValidFeedbackRating(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    (value === SKIP_RATING || (value >= RATING_MIN && value <= RATING_MAX))
  );
}

export function parseFeedbackRating(value: string): number | null {
  const text = value.trim();
  if (!/^-?\d+$/.test(text)) {
    return null;
  }
  const parsed = Number(text);
  return isValidFeedbackRating(parsed) ? parsed : null;
}

export function buildFeedbackPayload(
  workoutItemId: number,
  rating: number,
  options: { difficulty?: FeedbackDifficulty | null; comment?: string | null } = {},
): FeedbackCreate {
  if (!Number.isInteger(workoutItemId) || workoutItemId < 1) {
    throw new RangeError("Некорректный идентификатор элемента тренировки");
  }
  if (!isValidFeedbackRating(rating)) {
    throw new RangeError("Оценка должна быть от 1 до 10 или -1 (пропуск)");
  }
  const payload: FeedbackCreate = { workout_item_id: workoutItemId, rating };
  if (options.difficulty) {
    payload.difficulty = options.difficulty;
  }
  const comment = options.comment?.trim();
  if (comment) {
    payload.comment = comment.slice(0, 1000);
  }
  return payload;
}

export function applyFeedbackResult(
  item: WorkoutDetailItem,
  result: FeedbackResult,
): WorkoutDetailItem {
  return {
    ...item,
    rating: result.rating,
    is_skipped: result.is_skipped,
  };
}

/** После замены backend сбрасывает пропуск и сохраняет новое XAI у упражнения. */
export function applyReplacementResult(
  item: WorkoutDetailItem,
  response: ReplacementResponse,
): WorkoutDetailItem {
  return {
    ...item,
    xai: response.exercise.xai,
    rating: SKIP_RATING,
    is_skipped: false,
    exercise: {
      ...item.exercise,
      id: response.exercise.id,
      title: response.exercise.title,
      desc: response.exercise.desc,
      body_part: response.exercise.body_part,
      equipment: response.exercise.equipment,
      level: response.exercise.level,
      type: response.exercise.type,
    },
  };
}

export function isItemCompleted(item: WorkoutDetailItem): boolean {
  return item.is_skipped || item.rating !== null;
}

/** Оценка 1–10 выставлена (служебный rating = -1 после замены оценкой не является). */
export function isItemRated(item: Pick<WorkoutDetailItem, "rating" | "is_skipped">): boolean {
  return !item.is_skipped && item.rating !== null && item.rating >= RATING_MIN;
}

/** Человекочитаемый статус элемента плана для UI выполнения тренировки. */
export function workoutItemStatusLabel(
  item: Pick<WorkoutDetailItem, "rating" | "is_skipped">,
): string {
  if (item.is_skipped) {
    return "Пропущено";
  }
  if (isItemRated(item)) {
    return `Оценка ${item.rating} / 10`;
  }
  return "Не оценено";
}

export function sortWorkoutItems(items: readonly WorkoutDetailItem[]): WorkoutDetailItem[] {
  return [...items].sort((a, b) => a.order - b.order);
}

export function formatTimer(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function tickTimer(seconds: number): number {
  if (!Number.isFinite(seconds)) {
    return 0;
  }
  return Math.max(0, Math.floor(seconds) - 1);
}

export interface WorkoutSummary {
  duration: number | null;
  muscles: string[];
  level: string | null;
  equipment: string[];
  injuries: string[];
}

function readNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function readStringList(value: unknown): string[] {
  return Array.isArray(value)
    ? uniqueStrings(value.filter((item): item is string => typeof item === "string"))
    : [];
}

/** Безопасно читает plan_data из GET /api/workouts/{id}. */
export function extractWorkoutSummary(planData: Record<string, unknown> | null | undefined): WorkoutSummary {
  const data = planData ?? {};
  const level = typeof data.user_level_str === "string" ? data.user_level_str : null;
  return {
    duration: readNumber(data.duration),
    muscles: readStringList(data.target_muscles),
    level,
    equipment: readStringList(data.equipment),
    injuries: readStringList(data.injuries),
  };
}

export function mentionsExercise(list: readonly WorkoutExercise[], exerciseId: number): boolean {
  return list.some((item) => item.id === exerciseId);
}
