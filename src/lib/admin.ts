import type { SystemSettings, SystemSettingsInput, UserRole } from "@/lib/api/types";

export const TEXT_FIELD_MAX_LENGTH = 100;
export const WORD_MAX_LENGTH = 100;
export const AUDIT_STATUSES = ["success", "error", "denied"] as const;
export type AuditStatus = (typeof AUDIT_STATUSES)[number];

export interface ReferenceDraft {
  name: string;
  word: string;
}

export type ReferenceField = "name" | "word";
export type ReferenceErrors = Partial<Record<ReferenceField, string>>;

export interface DifficultyWordDraft {
  word: string;
  difficulty_mod: string;
}

export type DifficultyWordField = "word" | "difficulty_mod";
export type DifficultyWordErrors = Partial<Record<DifficultyWordField, string>>;

export interface SettingsDraft {
  name: string;
  weight_body: string;
  weight_equip: string;
  weight_level: string;
  is_active: boolean;
}

export type SettingsField =
  | "name"
  | "weight_body"
  | "weight_equip"
  | "weight_level";
export type SettingsErrors = Partial<Record<SettingsField, string>>;

function textError(value: string, label: string, maxLength = TEXT_FIELD_MAX_LENGTH): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return `Укажите ${label}`;
  }
  if (trimmed.length > maxLength) {
    return `${label[0].toUpperCase()}${label.slice(1)} — не более ${maxLength} символов`;
  }
  return null;
}

export function validateReferenceDraft(draft: ReferenceDraft): ReferenceErrors {
  const errors: ReferenceErrors = {};
  const nameError = textError(draft.name, "название");
  if (nameError) {
    errors.name = nameError;
  }
  const wordError = textError(draft.word, "слово/флаг");
  if (wordError) {
    errors.word = wordError;
  }
  return errors;
}

export function prepareReferenceInput(draft: ReferenceDraft): { name: string; word: string } {
  return { name: draft.name.trim(), word: draft.word.trim() };
}

export function parseDecimal(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function validateDifficultyWordDraft(draft: DifficultyWordDraft): DifficultyWordErrors {
  const errors: DifficultyWordErrors = {};
  const wordError = textError(draft.word, "слово", WORD_MAX_LENGTH);
  if (wordError) {
    errors.word = wordError;
  }
  const mod = parseDecimal(draft.difficulty_mod);
  if (mod === null) {
    errors.difficulty_mod = "Укажите число, например 0.7";
  } else if (mod < 0) {
    errors.difficulty_mod = "Модификатор не может быть отрицательным";
  }
  return errors;
}

export function prepareDifficultyWordInput(draft: DifficultyWordDraft): {
  word: string;
  difficulty_mod: number;
} {
  const difficultyMod = parseDecimal(draft.difficulty_mod);
  if (difficultyMod === null || difficultyMod < 0) {
    throw new RangeError("Некорректный модификатор сложности");
  }
  return { word: draft.word.trim(), difficulty_mod: difficultyMod };
}

export function parseWeight(value: string): number | null {
  const parsed = parseDecimal(value);
  if (parsed === null || parsed < 0 || parsed > 1) {
    return null;
  }
  return parsed;
}

export function validateSettingsDraft(draft: SettingsDraft): SettingsErrors {
  const errors: SettingsErrors = {};
  const nameError = textError(draft.name, "название профиля");
  if (nameError) {
    errors.name = nameError;
  }
  const fields: Array<[SettingsField, string, string]> = [
    ["weight_body", draft.weight_body, "Вес собственного веса"],
    ["weight_equip", draft.weight_equip, "Вес инвентаря"],
    ["weight_level", draft.weight_level, "Вес уровня"],
  ];
  for (const [field, value, label] of fields) {
    if (parseWeight(value) === null) {
      errors[field] = `${label}: укажите число от 0 до 1`;
    }
  }
  return errors;
}

export function prepareSettingsInput(draft: SettingsDraft): SystemSettingsInput {
  const weightBody = parseWeight(draft.weight_body);
  const weightEquip = parseWeight(draft.weight_equip);
  const weightLevel = parseWeight(draft.weight_level);
  const name = draft.name.trim();
  if (!name || weightBody === null || weightEquip === null || weightLevel === null) {
    throw new RangeError("Некорректные данные профиля весов");
  }
  return {
    name,
    weight_body: weightBody,
    weight_equip: weightEquip,
    weight_level: weightLevel,
    is_active: draft.is_active,
  };
}

export function settingsToDraft(item: SystemSettings): SettingsDraft {
  return {
    name: item.name,
    weight_body: String(item.weight_body),
    weight_equip: String(item.weight_equip),
    weight_level: String(item.weight_level),
    is_active: item.is_active,
  };
}

export function countActiveSettings(items: readonly Pick<SystemSettings, "is_active">[]): number {
  return items.filter((item) => item.is_active).length;
}

export function isValidRole(value: string): value is UserRole {
  return value === "user" || value === "admin";
}

export function nextUserRole(role: UserRole): UserRole {
  return role === "admin" ? "user" : "admin";
}

export function formatAuditPayload(payload: Record<string, unknown> | undefined | null): string {
  if (!payload || Object.keys(payload).length === 0) {
    return "—";
  }
  try {
    return JSON.stringify(payload, null, 2);
  } catch {
    return String(payload);
  }
}

export function parsePositiveId(value: string): number | null {
  const text = value.trim();
  if (!/^\d+$/.test(text)) {
    return null;
  }
  const parsed = Number(text);
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : null;
}

export interface AuditFilterValues {
  action: string;
  user_id: string;
  status: "" | AuditStatus;
}

export const EMPTY_AUDIT_FILTERS: AuditFilterValues = {
  action: "",
  user_id: "",
  status: "",
};

export function buildAuditParams(
  filters: AuditFilterValues,
  page: { skip: number; limit: number },
): { skip: number; limit: number; action?: string; user_id?: number; status?: AuditStatus } {
  const params: { skip: number; limit: number; action?: string; user_id?: number; status?: AuditStatus } = {
    skip: page.skip,
    limit: page.limit,
  };
  const action = filters.action.trim();
  if (action) {
    params.action = action;
  }
  if (filters.user_id.trim()) {
    const userId = parsePositiveId(filters.user_id);
    if (userId !== null) {
      params.user_id = userId;
    }
  }
  if (filters.status && AUDIT_STATUSES.includes(filters.status)) {
    params.status = filters.status;
  }
  return params;
}
