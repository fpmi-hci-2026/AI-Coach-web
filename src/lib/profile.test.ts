import { describe, expect, it } from "vitest";
import type { User } from "@/lib/api/types";
import {
  buildProfileUpdate,
  hasProfileChanges,
  hasProfileErrors,
  profileToDraft,
  validateProfileDraft,
} from "./profile";

const USER: User = {
  id: 1,
  name: "Анна",
  email: "anna@example.com",
  role: "user",
  level: "Beginner",
  equipment: ["Body Only", "Dumbbell"],
  injuries: ["Spine (Позвоночник)"],
};

describe("profile helpers", () => {
  it("profileToDraft переносит профиль в черновик", () => {
    expect(profileToDraft(USER)).toEqual({
      level: "Beginner",
      equipment: ["Body Only", "Dumbbell"],
      injuries: ["Spine (Позвоночник)"],
    });
    expect(profileToDraft({ ...USER, level: null, equipment: [], injuries: [] })).toEqual({
      level: "",
      equipment: [],
      injuries: [],
    });
  });

  it("buildProfileUpdate не включает неизменённые поля", () => {
    const initial = profileToDraft(USER);
    expect(buildProfileUpdate(initial, { ...initial })).toEqual({});
    expect(hasProfileChanges({})).toBe(false);

    // Порядок инвентаря не считается изменением.
    const reordered = buildProfileUpdate(initial, {
      ...initial,
      equipment: ["Dumbbell", "Body Only"],
    });
    expect(reordered).toEqual({});

    const partial = buildProfileUpdate(initial, { ...initial, level: "Expert" });
    expect(partial).toEqual({ level: "Expert" });
    expect(hasProfileChanges(partial)).toBe(true);
  });

  it("buildProfileUpdate передаёт [] для очистки списков", () => {
    const initial = profileToDraft(USER);
    const cleared = buildProfileUpdate(initial, {
      level: "Beginner",
      equipment: [],
      injuries: [],
    });
    expect(cleared).toEqual({ equipment: [], injuries: [] });
  });

  it("buildProfileUpdate добавляет и убирает выбранные значения", () => {
    const initial = profileToDraft(USER);
    const changed = buildProfileUpdate(initial, {
      level: "Intermediate",
      equipment: ["Dumbbell", "Bands"],
      injuries: ["Spine (Позвоночник)", "Knee (Колени)"],
    });
    expect(changed).toEqual({
      level: "Intermediate",
      equipment: ["Dumbbell", "Bands"],
      injuries: ["Spine (Позвоночник)", "Knee (Колени)"],
    });
  });

  it("пустой уровень не отправляется (null означает «не менять»)", () => {
    const initial = profileToDraft({ ...USER, level: null });
    expect(initial.level).toBe("");
    expect(buildProfileUpdate(initial, { ...initial, level: "" })).toEqual({});
    expect(buildProfileUpdate(initial, { ...initial, level: "Expert" })).toEqual({
      level: "Expert",
    });
  });

  it("validateProfileDraft проверяет значения по справочникам", () => {
    const options = {
      equipment: ["Body Only", "Dumbbell"],
      injuries: ["Spine (Позвоночник)"],
    };
    expect(
      validateProfileDraft(
        { level: "Beginner", equipment: ["Dumbbell"], injuries: [] },
        options,
      ),
    ).toEqual({});
    const errors = validateProfileDraft(
      {
        level: "Expert",
        equipment: ["Unknown"],
        injuries: ["Unknown Injury"],
      },
      options,
    );
    expect(errors.equipment).toContain("Unknown");
    expect(errors.injuries).toContain("Unknown Injury");
    expect(hasProfileErrors(errors)).toBe(true);
    expect(hasProfileErrors({})).toBe(false);
  });

  it("validateProfileDraft проверяет уровень из списка", () => {
    const errors = validateProfileDraft(
      { level: "Expert", equipment: [], injuries: [] },
      { levels: ["Beginner", "Intermediate"] },
    );
    expect(errors.level).toBe("Выберите уровень из списка");
  });
});
