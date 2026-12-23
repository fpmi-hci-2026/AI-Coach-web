import type { ProfileUpdate, User, UserLevel } from "@/lib/api/types";
import { sameStringSet, uniqueStrings } from "@/lib/selection";

export interface ProfileDraft {
  level: UserLevel | "";
  equipment: string[];
  injuries: string[];
}

export type ProfileField = "level" | "equipment" | "injuries";
export type ProfileErrors = Partial<Record<ProfileField, string>>;

export const PROFILE_LEVELS: UserLevel[] = ["Beginner", "Intermediate", "Expert"];

export function profileToDraft(user: User): ProfileDraft {
  return {
    level: user.level ?? "",
    equipment: uniqueStrings(user.equipment ?? []),
    injuries: uniqueStrings(user.injuries ?? []),
  };
}

export function validateProfileDraft(
  draft: ProfileDraft,
  options: {
    levels?: readonly UserLevel[];
    equipment?: readonly string[];
    injuries?: readonly string[];
  } = {},
): ProfileErrors {
  const errors: ProfileErrors = {};
  const levels = options.levels?.length ? options.levels : PROFILE_LEVELS;
  if (draft.level && !levels.includes(draft.level)) {
    errors.level = "Выберите уровень из списка";
  }

  const equipment = uniqueStrings(draft.equipment);
  if (options.equipment && equipment.some((value) => !options.equipment?.includes(value))) {
    const unknown = equipment.filter((value) => !options.equipment?.includes(value));
    errors.equipment = `Неизвестный инвентарь: ${unknown.join(", ")}`;
  }

  const injuries = uniqueStrings(draft.injuries);
  if (options.injuries && injuries.some((value) => !options.injuries?.includes(value))) {
    const unknown = injuries.filter((value) => !options.injuries?.includes(value));
    errors.injuries = `Неизвестные ограничения: ${unknown.join(", ")}`;
  }

  return errors;
}

export function hasProfileErrors(errors: ProfileErrors): boolean {
  return Object.values(errors).some(Boolean);
}

/**
 * Частичное обновление: в тело попадают только изменённые поля.
 * null/отсутствие поля — «не менять»; [] — очистить список.
 */
export function buildProfileUpdate(
  initial: ProfileDraft,
  draft: ProfileDraft,
): ProfileUpdate {
  const update: ProfileUpdate = {};
  if (draft.level && draft.level !== initial.level) {
    update.level = draft.level;
  }

  const equipment = uniqueStrings(draft.equipment);
  if (!sameStringSet(initial.equipment, equipment)) {
    update.equipment = equipment;
  }

  const injuries = uniqueStrings(draft.injuries);
  if (!sameStringSet(initial.injuries, injuries)) {
    update.injuries = injuries;
  }

  return update;
}

export function hasProfileChanges(update: ProfileUpdate): boolean {
  return Object.keys(update).length > 0;
}
