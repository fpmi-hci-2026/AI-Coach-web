import { describe, expect, it } from "vitest";
import type { SystemSettings } from "@/lib/api/types";
import {
  AUDIT_STATUSES,
  EMPTY_AUDIT_FILTERS,
  buildAuditParams,
  countActiveSettings,
  formatAuditPayload,
  isValidRole,
  nextUserRole,
  parseDecimal,
  parsePositiveId,
  parseWeight,
  prepareDifficultyWordInput,
  prepareReferenceInput,
  prepareSettingsInput,
  settingsToDraft,
  validateDifficultyWordDraft,
  validateReferenceDraft,
  validateSettingsDraft,
  type SettingsDraft,
} from "./admin";

const SETTINGS: SystemSettings = {
  id: 1,
  name: "Базовый",
  weight_body: 0.7,
  weight_equip: 0.2,
  weight_level: 0.5,
  is_active: true,
};

describe("admin reference helpers", () => {
  it("валидирует и подготавливает справочник ограничений/инвентаря", () => {
    expect(validateReferenceDraft({ name: "  Кифоз ", word: " Spine_Load " })).toEqual({});
    expect(prepareReferenceInput({ name: "  Кифоз ", word: " Spine_Load " })).toEqual({
      name: "Кифоз",
      word: "Spine_Load",
    });

    const errors = validateReferenceDraft({ name: "   ", word: "" });
    expect(errors.name).toContain("название");
    expect(errors.word).toContain("слово");

    const tooLong = validateReferenceDraft({ name: "x".repeat(101), word: "word" });
    expect(tooLong.name).toContain("100");
  });

  it("валидирует слово сложности и модификатор", () => {
    expect(validateDifficultyWordDraft({ word: "tempo", difficulty_mod: "0.7" })).toEqual({});
    expect(validateDifficultyWordDraft({ word: "tempo", difficulty_mod: "0,7" })).toEqual({});
    expect(prepareDifficultyWordInput({ word: " tempo ", difficulty_mod: "0,7" })).toEqual({
      word: "tempo",
      difficulty_mod: 0.7,
    });

    const errors = validateDifficultyWordDraft({ word: "", difficulty_mod: "-0.1" });
    expect(errors.word).toBeDefined();
    expect(errors.difficulty_mod).toContain("отрицательным");

    expect(validateDifficultyWordDraft({ word: "tempo", difficulty_mod: "abc" }).difficulty_mod).toContain(
      "число",
    );
    expect(() => prepareDifficultyWordInput({ word: "x", difficulty_mod: "abc" })).toThrow(RangeError);
    expect(() => prepareDifficultyWordInput({ word: "x", difficulty_mod: "2" })).not.toThrow();
  });

  it("разбирает десятичные числа и веса 0–1", () => {
    expect(parseDecimal(" 0.75 ")).toBe(0.75);
    expect(parseDecimal("0,75")).toBe(0.75);
    expect(parseDecimal("-1")).toBe(-1);
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("abc")).toBeNull();
    expect(parseDecimal("1e-3")).toBeNull();
    expect(parseWeight("0")).toBe(0);
    expect(parseWeight("1")).toBe(1);
    expect(parseWeight("0,5")).toBe(0.5);
    expect(parseWeight("1.1")).toBeNull();
    expect(parseWeight("-0.1")).toBeNull();
    expect(parseWeight("abc")).toBeNull();
  });
});

describe("admin settings helpers", () => {
  const draft: SettingsDraft = {
    name: " Профиль для зала ",
    weight_body: "0,7",
    weight_equip: "0.2",
    weight_level: "0.5",
    is_active: true,
  };

  it("валидирует и подготавливает профиль весов", () => {
    expect(validateSettingsDraft(draft)).toEqual({});
    expect(prepareSettingsInput(draft)).toEqual({
      name: "Профиль для зала",
      weight_body: 0.7,
      weight_equip: 0.2,
      weight_level: 0.5,
      is_active: true,
    });

    const errors = validateSettingsDraft({
      name: "",
      weight_body: "2",
      weight_equip: "-1",
      weight_level: "abc",
      is_active: false,
    });
    expect(errors.name).toBeDefined();
    expect(errors.weight_body).toContain("от 0 до 1");
    expect(errors.weight_equip).toContain("от 0 до 1");
    expect(errors.weight_level).toContain("от 0 до 1");
    expect(() =>
      prepareSettingsInput({ ...draft, weight_body: "2" }),
    ).toThrow(RangeError);
    expect(() => prepareSettingsInput({ ...draft, name: " " })).toThrow(RangeError);
  });

  it("settingsToDraft и подсчёт активных профилей", () => {
    expect(settingsToDraft(SETTINGS)).toEqual({
      name: "Базовый",
      weight_body: "0.7",
      weight_equip: "0.2",
      weight_level: "0.5",
      is_active: true,
    });
    expect(countActiveSettings([SETTINGS, { ...SETTINGS, id: 2, is_active: false }])).toBe(1);
    expect(countActiveSettings([{ is_active: false }, { is_active: true }])).toBe(1);
    expect(countActiveSettings([])).toBe(0);
  });
});

describe("admin users/audit helpers", () => {
  it("проверяет роли и переключает их", () => {
    expect(isValidRole("admin")).toBe(true);
    expect(isValidRole("user")).toBe(true);
    expect(isValidRole("moderator")).toBe(false);
    expect(nextUserRole("user")).toBe("admin");
    expect(nextUserRole("admin")).toBe("user");
  });

  it("форматирует payload аудита и парсит id", () => {
    expect(formatAuditPayload(null)).toBe("—");
    expect(formatAuditPayload({})).toBe("—");
    expect(formatAuditPayload({ a: 1 })).toBe('{\n  "a": 1\n}');
    expect(parsePositiveId("12")).toBe(12);
    expect(parsePositiveId(" 5 ")).toBe(5);
    expect(parsePositiveId("0")).toBeNull();
    expect(parsePositiveId("1.5")).toBeNull();
    expect(parsePositiveId("abc")).toBeNull();
  });

  it("собирает параметры запроса аудит-лога", () => {
    expect(AUDIT_STATUSES).toEqual(["success", "error", "denied"]);
    expect(EMPTY_AUDIT_FILTERS).toEqual({ action: "", user_id: "", status: "" });
    expect(buildAuditParams(EMPTY_AUDIT_FILTERS, { skip: 0, limit: 20 })).toEqual({
      skip: 0,
      limit: 20,
    });
    expect(
      buildAuditParams(
        { action: " generate_workout ", user_id: " 7 ", status: "success" },
        { skip: 20, limit: 10 },
      ),
    ).toEqual({
      skip: 20,
      limit: 10,
      action: "generate_workout",
      user_id: 7,
      status: "success",
    });
    // Некорректный user_id не попадает в query и не ломает запрос.
    expect(
      buildAuditParams({ action: "", user_id: "abc", status: "" }, { skip: 0, limit: 10 }),
    ).toEqual({ skip: 0, limit: 10 });
  });
});
