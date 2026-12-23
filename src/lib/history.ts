import type { WorkoutHistoryEntry } from "@/lib/api/types";

export const HISTORY_PAGE_SIZE = 10;
export const STATS_PERIODS = [7, 30, 90, 365] as const;
export const DEFAULT_STATS_PERIOD = 30;

export function pageForSkip(skip: number, pageSize: number): number {
  if (!Number.isFinite(skip) || !Number.isFinite(pageSize) || pageSize <= 0 || skip < 0) {
    return 1;
  }
  return Math.floor(skip / pageSize) + 1;
}

export function totalPages(total: number | null, pageSize: number): number | null {
  if (total === null || !Number.isFinite(total) || total < 0 || pageSize <= 0) {
    return null;
  }
  if (total === 0) {
    return 1;
  }
  return Math.max(1, Math.ceil(total / pageSize));
}

export function canGoPrev(skip: number): boolean {
  return Number.isFinite(skip) && skip > 0;
}

export function canGoNext(
  skip: number,
  pageSize: number,
  total: number | null,
  currentCount: number,
): boolean {
  if (total !== null) {
    return skip + pageSize < total;
  }
  return currentCount >= pageSize;
}

export interface HistoryEntryStats {
  rated: number;
  skipped: number;
  unrated: number;
}

export function getHistoryEntryStats(
  entry: Pick<WorkoutHistoryEntry, "exercises">,
): HistoryEntryStats {
  let rated = 0;
  let skipped = 0;
  let unrated = 0;
  for (const exercise of entry.exercises) {
    if (exercise.skipped || exercise.rating === -1) {
      skipped += 1;
    } else if (exercise.rating !== null && exercise.rating !== undefined) {
      rated += 1;
    } else {
      unrated += 1;
    }
  }
  return { rated, skipped, unrated };
}

export function describeHistoryExercise(
  exercise: WorkoutHistoryEntry["exercises"][number],
): string {
  if (exercise.skipped || exercise.rating === -1) {
    return "Пропущено / заменено";
  }
  if (exercise.rating === null || exercise.rating === undefined) {
    return "Без оценки";
  }
  return `Оценка ${exercise.rating} / 10`;
}

export function muscleBreakdown(byMuscle: Record<string, number> | undefined): Array<[string, number]> {
  if (!byMuscle) {
    return [];
  }
  return Object.entries(byMuscle)
    .filter(([, count]) => Number.isFinite(count) && count > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
