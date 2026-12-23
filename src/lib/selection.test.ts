import { describe, expect, it } from "vitest";
import { sameStringSet, toggleInList, uniqueStrings } from "./selection";

describe("selection", () => {
  it("toggleInList добавляет и убирает значения, соблюдая лимит", () => {
    expect(toggleInList([], "Chest")).toEqual(["Chest"]);
    expect(toggleInList(["Chest"], "Chest")).toEqual([]);
    expect(toggleInList(["Chest", "Glutes"], "Glutes")).toEqual(["Chest"]);
    expect(toggleInList(["Chest"], "Glutes", 1)).toEqual(["Chest"]);
    expect(toggleInList(["Chest"], "Glutes", 2)).toEqual(["Chest", "Glutes"]);
  });

  it("uniqueStrings чистит пробелы и дубликаты", () => {
    expect(uniqueStrings(["  Body Only ", "Dumbbell", "Body Only", "", "   "])).toEqual([
      "Body Only",
      "Dumbbell",
    ]);
  });

  it("sameStringSet сравнивает без учёта порядка", () => {
    expect(sameStringSet(["Body Only", "Dumbbell"], ["Dumbbell", " Body Only "])).toBe(true);
    expect(sameStringSet(["Body Only"], [])).toBe(false);
    expect(sameStringSet(["Body Only"], ["Dumbbell"])).toBe(false);
    expect(sameStringSet(["Body Only", "Dumbbell"], ["Body Only"])).toBe(false);
  });
});
