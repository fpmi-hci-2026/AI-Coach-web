let counter = 0;

/** Уникальный суффикс в рамках процесса/прогона: исключает коллизии между тестами и воркерами. */
export function uniqueSuffix(): string {
  counter += 1;
  return `${Date.now().toString(36)}-${process.pid.toString(36)}-${counter}`;
}

export function uniqueEmail(prefix = "e2e"): string {
  return `${prefix}.${uniqueSuffix()}@example.com`.toLowerCase();
}

export function uniqueName(prefix = "E2E"): string {
  return `${prefix} ${uniqueSuffix()}`;
}

export function uniqueTag(prefix = "tag"): string {
  return `${prefix}-${uniqueSuffix()}`;
}

export const TEST_PASSWORD = "E2EPass123!";

export type EquipmentMode = "profile" | "body-only" | "custom";
export type InjuriesMode = "profile" | "none" | "custom";

export interface GeneratePayload {
  target_muscles: string[];
  duration: number;
  user_level_str: "Beginner" | "Intermediate" | "Expert";
  equipment?: string[] | null;
  injuries?: string[] | null;
}

/** Детерминированный запрос генерации: одна мышца, 45 минут, начинающий, без ограничений. */
export const DEFAULT_GENERATE_PAYLOAD: GeneratePayload = {
  target_muscles: ["Quadriceps"],
  duration: 45,
  user_level_str: "Beginner",
  equipment: ["Body Only", "Dumbbell"],
  injuries: [],
};

export const SPINE_INJURY = "Spine (Позвоночник)";
export const KNEE_INJURY = "Knee (Колени)";
export const SHOULDER_INJURY = "Shoulder (Плечи)";
