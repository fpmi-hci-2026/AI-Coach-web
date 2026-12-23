import { describe, expect, it } from "vitest";
import {
  DEFAULT_STATS_PERIOD,
  HISTORY_PAGE_SIZE,
  STATS_PERIODS,
  canGoNext,
  canGoPrev,
  getHistoryEntryStats,
  muscleBreakdown,
  pageForSkip,
  totalPages,
} from "./history";

describe("history helpers", () => {
  it("вычисляет номер страницы и общее число страниц", () => {
    expect(HISTORY_PAGE_SIZE).toBe(10);
    expect(DEFAULT_STATS_PERIOD).toBe(30);
    expect(STATS_PERIODS).toContain(7);
    expect(pageForSkip(0, 10)).toBe(1);
    expect(pageForSkip(10, 10)).toBe(2);
    expect(pageForSkip(25, 10)).toBe(3);
    expect(pageForSkip(-5, 10)).toBe(1);
    expect(pageForSkip(0, 0)).toBe(1);

    expect(totalPages(25, 10)).toBe(3);
    expect(totalPages(0, 10)).toBe(1);
    expect(totalPages(10, 10)).toBe(1);
    expect(totalPages(null, 10)).toBeNull();
    expect(totalPages(-1, 10)).toBeNull();
    expect(totalPages(10, 0)).toBeNull();
  });

  it("определяет доступность кнопок пагинации", () => {
    expect(canGoPrev(0)).toBe(false);
    expect(canGoPrev(10)).toBe(true);
    expect(canGoNext(0, 10, 25, 10)).toBe(true);
    expect(canGoNext(20, 10, 25, 5)).toBe(false);
    expect(canGoNext(0, 10, null, 10)).toBe(true);
    expect(canGoNext(0, 10, null, 9)).toBe(false);
  });

  it("группирует и сортирует статистику по мышцам", () => {
    expect(muscleBreakdown(undefined)).toEqual([]);
    expect(muscleBreakdown({})).toEqual([]);
    expect(muscleBreakdown({ Quadriceps: 4, Glutes: 3, Chest: 0, Back: 3 })).toEqual([
      ["Quadriceps", 4],
      ["Back", 3],
      ["Glutes", 3],
    ]);
  });

  it("getHistoryEntryStats обрабатывает пустой список", () => {
    expect(getHistoryEntryStats({ exercises: [] })).toEqual({
      rated: 0,
      skipped: 0,
      unrated: 0,
    });
  });
});
