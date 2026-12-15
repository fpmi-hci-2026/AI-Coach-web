import { describe, expect, it } from "vitest";
import {
  EQUIPMENT_LABELS,
  EXERCISE_TYPE_LABELS,
  LEVEL_LABELS,
  MUSCLE_LABELS,
  labelFor,
} from "./labels";

describe("labelFor", () => {
  it("возвращает русскую подпись для известного значения", () => {
    expect(labelFor(MUSCLE_LABELS, "Quadriceps")).toBe("Квадрицепсы");
    expect(labelFor(EQUIPMENT_LABELS, "Dumbbell")).toBe("Гантели");
    expect(labelFor(EXERCISE_TYPE_LABELS, "Strength")).toBe("Силовое");
    expect(LEVEL_LABELS.Expert).toBe("Продвинутый");
  });

  it("возвращает исходное значение для неизвестного ключа", () => {
    expect(labelFor(MUSCLE_LABELS, "UnknownMuscle")).toBe("UnknownMuscle");
  });
});
