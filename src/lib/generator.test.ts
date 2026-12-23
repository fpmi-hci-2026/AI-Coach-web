import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LAST_WORKOUT_STORAGE_KEY,
  buildGeneratorPayload,
  createEmptyGeneratorForm,
  parseDuration,
  readLastWorkoutId,
  saveLastWorkoutId,
  validateGeneratorForm,
  hasGeneratorErrors,
  type GeneratorFormValues,
} from "./generator";

function validForm(overrides: Partial<GeneratorFormValues> = {}): GeneratorFormValues {
  return {
    target_muscles: ["Quadriceps", "Glutes"],
    duration: 45,
    user_level_str: "Intermediate",
    equipmentMode: "profile",
    equipment: [],
    injuriesMode: "profile",
    injuries: [],
    ...overrides,
  };
}

const OPTIONS = {
  muscles: ["Quadriceps", "Glutes", "Chest"],
  equipment: ["Body Only", "Dumbbell"],
  injuries: ["Spine (Позвоночник)", "Knee (Колени)"],
};

describe("generator helpers", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("createEmptyGeneratorForm подставляет уровень и значения по умолчанию", () => {
    expect(createEmptyGeneratorForm()).toEqual({
      target_muscles: [],
      duration: 45,
      user_level_str: "Beginner",
      equipmentMode: "profile",
      equipment: [],
      injuriesMode: "profile",
      injuries: [],
    });
    expect(createEmptyGeneratorForm("Expert").user_level_str).toBe("Expert");
  });

  it("parseDuration принимает только целые минуты 30–120", () => {
    expect(parseDuration("30")).toBe(30);
    expect(parseDuration(" 120 ")).toBe(120);
    expect(parseDuration(45)).toBe(45);
    expect(parseDuration("29")).toBeNull();
    expect(parseDuration("121")).toBeNull();
    expect(parseDuration("45.5")).toBeNull();
    expect(parseDuration("abc")).toBeNull();
    expect(parseDuration("")).toBeNull();
    expect(parseDuration(NaN)).toBeNull();
  });

  it("валидирует обязательные поля анкеты", () => {
    const errors = validateGeneratorForm(
      validForm({
        target_muscles: [],
        duration: 10,
        user_level_str: "",
      }),
      OPTIONS,
    );
    expect(errors.target_muscles).toContain("хотя бы одну");
    expect(errors.duration).toContain("30");
    expect(errors.user_level_str).toBe("Выберите уровень подготовки");
    expect(hasGeneratorErrors(errors)).toBe(true);
    expect(hasGeneratorErrors(validateGeneratorForm(validForm(), OPTIONS))).toBe(false);
  });

  it("проверяет лимит мышц и неизвестные значения справочников", () => {
    const tooMany = validateGeneratorForm(
      validForm({
        target_muscles: ["A", "B", "C", "D", "E", "F", "G", "H", "I"],
      }),
      OPTIONS,
    );
    expect(tooMany.target_muscles).toContain("не более 8");

    const unknown = validateGeneratorForm(
      validForm({
        target_muscles: ["Unknown"],
        equipmentMode: "custom",
        equipment: ["Unknown Eq"],
        injuriesMode: "custom",
        injuries: ["Unknown Injury"],
      }),
      OPTIONS,
    );
    expect(unknown.target_muscles).toContain("Неизвестные мышцы: Unknown");
    expect(unknown.equipment).toContain("Неизвестный инвентарь: Unknown Eq");
    expect(unknown.injuries).toContain("Неизвестные ограничения: Unknown Injury");
  });

  it("требует непустой ручной выбор инвентаря и ограничений", () => {
    const errors = validateGeneratorForm(
      validForm({ equipmentMode: "custom", equipment: [], injuriesMode: "custom", injuries: [] }),
      OPTIONS,
    );
    expect(errors.equipment).toContain("Body Only");
    expect(errors.injuries).toContain("Без ограничений");
  });

  it("строит payload с семантикой null / [] / custom", () => {
    expect(buildGeneratorPayload(validForm())).toEqual({
      target_muscles: ["Quadriceps", "Glutes"],
      duration: 45,
      user_level_str: "Intermediate",
      equipment: null,
      injuries: null,
    });

    expect(
      buildGeneratorPayload(
        validForm({
          equipmentMode: "body-only",
          injuriesMode: "none",
        }),
      ),
    ).toEqual({
      target_muscles: ["Quadriceps", "Glutes"],
      duration: 45,
      user_level_str: "Intermediate",
      equipment: [],
      injuries: [],
    });

    expect(
      buildGeneratorPayload(
        validForm({
          equipmentMode: "custom",
          equipment: ["Dumbbell", "Dumbbell", " Body Only "],
          injuriesMode: "custom",
          injuries: ["Spine (Позвоночник)"],
        }),
      ),
    ).toEqual({
      target_muscles: ["Quadriceps", "Glutes"],
      duration: 45,
      user_level_str: "Intermediate",
      equipment: ["Dumbbell", "Body Only"],
      injuries: ["Spine (Позвоночник)"],
    });
  });

  it("buildGeneratorPayload выбрасывает ошибку при невалидных значениях", () => {
    expect(() => buildGeneratorPayload(validForm({ duration: 10 }))).toThrow(RangeError);
    expect(() => buildGeneratorPayload(validForm({ user_level_str: "" }))).toThrow(RangeError);
  });

  it("сохраняет и читает workout_id в localStorage безопасно", () => {
    expect(readLastWorkoutId()).toBeNull();
    expect(() => saveLastWorkoutId(12)).not.toThrow();

    const store = new Map<string, string>();
    const localStorage = {
      getItem: vi.fn((key: string) => store.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => store.set(key, value)),
    };
    vi.stubGlobal("window", { localStorage });

    saveLastWorkoutId(0);
    saveLastWorkoutId(12);
    expect(localStorage.setItem).toHaveBeenCalledWith(LAST_WORKOUT_STORAGE_KEY, "12");
    expect(readLastWorkoutId()).toBe(12);

    store.set(LAST_WORKOUT_STORAGE_KEY, "abc");
    expect(readLastWorkoutId()).toBeNull();
    store.set(LAST_WORKOUT_STORAGE_KEY, "0");
    expect(readLastWorkoutId()).toBeNull();
  });

  it("игнорирует недоступный localStorage", () => {
    const localStorage = {
      getItem: vi.fn(() => {
        throw new Error("SecurityError");
      }),
      setItem: vi.fn(() => {
        throw new Error("QuotaExceededError");
      }),
    };
    vi.stubGlobal("window", { localStorage });
    expect(readLastWorkoutId()).toBeNull();
    expect(() => saveLastWorkoutId(5)).not.toThrow();
  });
});
