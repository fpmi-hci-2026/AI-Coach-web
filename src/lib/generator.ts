import type { GenerateWorkoutRequest, UserLevel } from "@/lib/api/types";
import { uniqueStrings } from "@/lib/selection";

export const MIN_DURATION_MINUTES = 30;
export const MAX_DURATION_MINUTES = 120;
export const MIN_TARGET_MUSCLES = 1;
export const MAX_TARGET_MUSCLES = 8;
export const USER_LEVELS: UserLevel[] = ["Beginner", "Intermediate", "Expert"];

export const LAST_WORKOUT_STORAGE_KEY = "ai-coach.last_workout_id";

export type EquipmentMode = "profile" | "body-only" | "custom";
export type InjuriesMode = "profile" | "none" | "custom";

export interface GeneratorFormValues {
  target_muscles: string[];
  duration: number | string;
  user_level_str: UserLevel | "";
  equipmentMode: EquipmentMode;
  equipment: string[];
  injuriesMode: InjuriesMode;
  injuries: string[];
}

export interface GeneratorOptions {
  muscles?: readonly string[];
  equipment?: readonly string[];
  injuries?: readonly string[];
  levels?: readonly UserLevel[];
}

export type GeneratorField =
  | "target_muscles"
  | "duration"
  | "user_level_str"
  | "equipment"
  | "injuries";

export type GeneratorErrors = Partial<Record<GeneratorField, string>>;

export function createEmptyGeneratorForm(level: UserLevel | null = null): GeneratorFormValues {
  return {
    target_muscles: [],
    duration: 45,
    user_level_str: level ?? "Beginner",
    equipmentMode: "profile",
    equipment: [],
    injuriesMode: "profile",
    injuries: [],
  };
}

export function parseDuration(value: number | string): number | null {
  if (typeof value === "number") {
    return Number.isInteger(value) &&
      value >= MIN_DURATION_MINUTES &&
      value <= MAX_DURATION_MINUTES
      ? value
      : null;
  }
  const text = value.trim();
  if (!/^\d+$/.test(text)) {
    return null;
  }
  const parsed = Number(text);
  return parsed >= MIN_DURATION_MINUTES && parsed <= MAX_DURATION_MINUTES ? parsed : null;
}

function unknownValues(selected: readonly string[], allowed?: readonly string[]): string[] {
  if (!allowed) {
    return [];
  }
  const allowedSet = new Set(allowed);
  return uniqueStrings(selected).filter((value) => !allowedSet.has(value));
}

export function validateGeneratorForm(
  values: GeneratorFormValues,
  options: GeneratorOptions = {},
): GeneratorErrors {
  const errors: GeneratorErrors = {};

  const muscles = uniqueStrings(values.target_muscles);
  if (muscles.length < MIN_TARGET_MUSCLES) {
    errors.target_muscles = "Выберите хотя бы одну целевую мышцу";
  } else if (muscles.length > MAX_TARGET_MUSCLES) {
    errors.target_muscles = `Можно выбрать не более ${MAX_TARGET_MUSCLES} целевых мышц`;
  } else {
    const unknown = unknownValues(muscles, options.muscles);
    if (unknown.length > 0) {
      errors.target_muscles = `Неизвестные мышцы: ${unknown.join(", ")}`;
    }
  }

  if (parseDuration(values.duration) === null) {
    errors.duration = `Укажите длительность от ${MIN_DURATION_MINUTES} до ${MAX_DURATION_MINUTES} минут`;
  }

  const levels = options.levels?.length ? options.levels : USER_LEVELS;
  if (!values.user_level_str || !levels.includes(values.user_level_str)) {
    errors.user_level_str = "Выберите уровень подготовки";
  }

  if (values.equipmentMode === "custom") {
    const selected = uniqueStrings(values.equipment);
    if (selected.length === 0) {
      errors.equipment = "Выберите инвентарь или режим «Только Body Only»";
    } else {
      const unknown = unknownValues(selected, options.equipment);
      if (unknown.length > 0) {
        errors.equipment = `Неизвестный инвентарь: ${unknown.join(", ")}`;
      }
    }
  }

  if (values.injuriesMode === "custom") {
    const selected = uniqueStrings(values.injuries);
    if (selected.length === 0) {
      errors.injuries = "Выберите ограничения или режим «Без ограничений»";
    } else {
      const unknown = unknownValues(selected, options.injuries);
      if (unknown.length > 0) {
        errors.injuries = `Неизвестные ограничения: ${unknown.join(", ")}`;
      }
    }
  }

  return errors;
}

export function hasGeneratorErrors(errors: GeneratorErrors): boolean {
  return Object.values(errors).some(Boolean);
}

/**
 * Преобразует форму в тело POST /api/workouts/generate.
 * profile -> null (backend берёт значения из профиля),
 * body-only/none -> [] (явный пустой список),
 * custom -> выбранные значения.
 */
export function buildGeneratorPayload(values: GeneratorFormValues): GenerateWorkoutRequest {
  const duration = parseDuration(values.duration);
  if (duration === null) {
    throw new RangeError(
      `Длительность должна быть от ${MIN_DURATION_MINUTES} до ${MAX_DURATION_MINUTES} минут`,
    );
  }
  if (!values.user_level_str) {
    throw new RangeError("Не выбран уровень подготовки");
  }

  const equipment =
    values.equipmentMode === "profile"
      ? null
      : values.equipmentMode === "body-only"
        ? []
        : uniqueStrings(values.equipment);
  const injuries =
    values.injuriesMode === "profile"
      ? null
      : values.injuriesMode === "none"
        ? []
        : uniqueStrings(values.injuries);

  return {
    target_muscles: uniqueStrings(values.target_muscles),
    duration,
    user_level_str: values.user_level_str,
    equipment,
    injuries,
  };
}

export function readLastWorkoutId(): number | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(LAST_WORKOUT_STORAGE_KEY);
    if (!raw || !/^\d+$/.test(raw)) {
      return null;
    }
    const id = Number(raw);
    return Number.isSafeInteger(id) && id >= 1 ? id : null;
  } catch {
    return null;
  }
}

export function saveLastWorkoutId(id: number): void {
  if (typeof window === "undefined" || !Number.isInteger(id) || id < 1) {
    return;
  }
  try {
    window.localStorage.setItem(LAST_WORKOUT_STORAGE_KEY, String(id));
  } catch {
    // localStorage может быть недоступен (приватный режим) — игнорируем.
  }
}
