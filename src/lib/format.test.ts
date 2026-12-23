import { describe, expect, it } from "vitest";
import {
  formatAverageRating,
  formatDateTime,
  formatMinutes,
  formatRating,
  pluralizeRu,
} from "./format";

describe("formatDateTime", () => {
  it("форматирует naive ISO-дату без зависимости от часового пояса", () => {
    expect(formatDateTime("2026-11-02T18:30:00")).toBe("02.11.2026, 18:30");
    expect(formatDateTime("2026-01-05 09:05:12.123456")).toBe("05.01.2026, 09:05");
  });

  it("возвращает прочерк для пустых и некорректных значений", () => {
    expect(formatDateTime(null)).toBe("—");
    expect(formatDateTime(undefined)).toBe("—");
    expect(formatDateTime("")).toBe("—");
    expect(formatDateTime("not-a-date")).toBe("—");
    expect(formatDateTime("2026-13-40T99:99:00")).toBe("—");
  });
});

describe("formatMinutes и formatRating", () => {
  it("форматирует длительность", () => {
    expect(formatMinutes(45)).toBe("45 мин");
    expect(formatMinutes(0)).toBe("0 мин");
    expect(formatMinutes(44.6)).toBe("45 мин");
    expect(formatMinutes(null)).toBe("—");
    expect(formatMinutes(undefined)).toBe("—");
    expect(formatMinutes(Number.NaN)).toBe("—");
  });

  it("форматирует оценки, пропуски и отсутствие оценки", () => {
    expect(formatRating(8)).toBe("8 / 10");
    expect(formatRating(-1)).toBe("Пропущено");
    expect(formatRating(5, true)).toBe("Пропущено");
    expect(formatRating(null)).toBe("Без оценки");
    expect(formatRating(undefined)).toBe("Без оценки");
  });

  it("форматирует среднюю оценку", () => {
    expect(formatAverageRating(7.8)).toBe("7,8 / 10");
    expect(formatAverageRating(8)).toBe("8,0 / 10");
    expect(formatAverageRating(null)).toBe("—");
    expect(formatAverageRating(Number.NaN)).toBe("—");
  });
});

describe("pluralizeRu", () => {
  const forms = { one: "тренировка", few: "тренировки", many: "тренировок" };

  it("выбирает форму по правилам русского языка", () => {
    expect(pluralizeRu(1, forms)).toBe("тренировка");
    expect(pluralizeRu(2, forms)).toBe("тренировки");
    expect(pluralizeRu(5, forms)).toBe("тренировок");
    expect(pluralizeRu(11, forms)).toBe("тренировок");
    expect(pluralizeRu(21, forms)).toBe("тренировка");
    expect(pluralizeRu(0, forms)).toBe("тренировок");
  });
});
