import { describe, expect, it } from "vitest";
import {
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  isValidEmail,
  validateLogin,
  validatePasswordResetConfirm,
  validatePasswordResetRequest,
  validateRegister,
  hasErrors,
} from "./validation";

describe("isValidEmail", () => {
  it("принимает корректные адреса", () => {
    expect(isValidEmail("anna@example.com")).toBe(true);
    expect(isValidEmail("  user.name+tag@sub.domain.ru  ")).toBe(true);
  });

  it("отклоняет пустые и некорректные адреса", () => {
    expect(isValidEmail("")).toBe(false);
    expect(isValidEmail("   ")).toBe(false);
    expect(isValidEmail("anna")).toBe(false);
    expect(isValidEmail("anna@")).toBe(false);
    expect(isValidEmail("anna@example")).toBe(false);
    expect(isValidEmail("an na@example.com")).toBe(false);
  });

  it("отклоняет слишком длинный адрес", () => {
    const longEmail = `${"a".repeat(EMAIL_MAX_LENGTH)}@example.com`;
    expect(isValidEmail(longEmail)).toBe(false);
  });
});

describe("validateLogin", () => {
  it("возвращает ошибки для пустой формы", () => {
    expect(validateLogin({ email: "", password: "" })).toEqual({
      email: "Введите e-mail",
      password: "Введите пароль",
    });
  });

  it("проверяет формат e-mail", () => {
    const errors = validateLogin({ email: "invalid", password: "secret" });
    expect(errors.email).toBe("Введите корректный e-mail");
    expect(errors.password).toBeUndefined();
  });

  it("принимает корректные данные", () => {
    const errors = validateLogin({ email: "anna@example.com", password: "Password123!" });
    expect(errors).toEqual({});
    expect(hasErrors(errors)).toBe(false);
  });
});

describe("validateRegister", () => {
  it("требует все поля", () => {
    const errors = validateRegister({ name: "", email: "", password: "" });
    expect(errors.name).toBe("Введите имя");
    expect(errors.email).toBe("Введите e-mail");
    expect(errors.password).toBe("Введите пароль");
    expect(hasErrors(errors)).toBe(true);
  });

  it("проверяет длину имени и пароля (граничные значения)", () => {
    const tooLongName = validateRegister({
      name: "x".repeat(NAME_MAX_LENGTH + 1),
      email: "anna@example.com",
      password: "1234567",
    });
    expect(tooLongName.name).toContain(String(NAME_MAX_LENGTH));
    expect(tooLongName.password).toBe("Пароль должен содержать не менее 8 символов");

    const tooLongPassword = validateRegister({
      name: "x".repeat(NAME_MAX_LENGTH),
      email: "anna@example.com",
      password: "p".repeat(129),
    });
    expect(tooLongPassword.name).toBeUndefined();
    expect(tooLongPassword.password).toBe("Пароль не должен превышать 128 символов");
  });

  it("принимает граничные корректные значения", () => {
    const errors = validateRegister({
      name: "  Анна  ",
      email: " anna@example.com ",
      password: "12345678",
    });
    expect(errors).toEqual({});
    expect(hasErrors(errors)).toBe(false);
  });

  it("возвращает ошибку некорректного e-mail", () => {
    const errors = validateRegister({
      name: "Анна",
      email: "anna@",
      password: "Password123!",
    });
    expect(errors.email).toBe("Введите корректный e-mail");
  });
});

describe("валидация восстановления пароля", () => {
  it("validatePasswordResetRequest проверяет e-mail", () => {
    expect(validatePasswordResetRequest({ email: "" })).toEqual({
      email: "Введите e-mail",
    });
    expect(validatePasswordResetRequest({ email: "bad" })).toEqual({
      email: "Введите корректный e-mail",
    });
    expect(validatePasswordResetRequest({ email: " anna@example.com " })).toEqual({});
  });

  it("validatePasswordResetConfirm проверяет токен, пароль и совпадение", () => {
    const empty = validatePasswordResetConfirm({
      token: "",
      new_password: "",
      confirm_password: "",
    });
    expect(empty.token).toContain("токен");
    expect(empty.new_password).toBe("Введите новый пароль");
    expect(empty.confirm_password).toBe("Повторите новый пароль");

    const shortToken = validatePasswordResetConfirm({
      token: "short",
      new_password: "1234567",
      confirm_password: "7654321",
    });
    expect(shortToken.token).toContain("16");
    expect(shortToken.new_password).toContain("8");
    expect(shortToken.confirm_password).toBe("Пароли не совпадают");

    const tooLong = validatePasswordResetConfirm({
      token: " 6f1c2f9e-4b7a-4c2e-9d1a-1234567890ab ",
      new_password: "p".repeat(129),
      confirm_password: "p".repeat(129),
    });
    expect(tooLong.token).toBeUndefined();
    expect(tooLong.new_password).toContain("128");
    expect(tooLong.confirm_password).toBeUndefined();

    expect(
      validatePasswordResetConfirm({
        token: "6f1c2f9e-4b7a-4c2e-9d1a-1234567890ab",
        new_password: "NewPassword123!",
        confirm_password: "NewPassword123!",
      }),
    ).toEqual({});
  });
});
