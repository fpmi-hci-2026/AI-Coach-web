import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { authErrorMessage, resetErrorMessage } from "./errors";
import {
  ACCESS_TOKEN_KEY,
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from "./storage";

describe("authErrorMessage", () => {
  it("показывает detail сервера для неверного входа, иначе fallback", () => {
    expect(
      authErrorMessage(new ApiError(401, "Неверный email или пароль"), "login"),
    ).toBe("Неверный email или пароль");
    expect(authErrorMessage(new ApiError(401, "custom detail"), "login")).toBe(
      "custom detail",
    );
    expect(authErrorMessage(new ApiError(401, undefined), "login")).toBe(
      "Неверный email или пароль",
    );
  });

  it("возвращает detail сервера для занятого e-mail при регистрации", () => {
    expect(
      authErrorMessage(
        new ApiError(400, "Пользователь с таким email уже существует"),
        "register",
      ),
    ).toBe("Пользователь с таким email уже существует");
    expect(authErrorMessage(new ApiError(400, undefined), "register")).toBe(
      "Пользователь с таким email уже существует",
    );
    expect(authErrorMessage(new ApiError(400, "   "), "register")).toBe(
      "Пользователь с таким email уже существует",
    );
  });

  it("обрабатывает лимит запросов, недоступность сервера и прочие ошибки", () => {
    expect(
      authErrorMessage(
        new ApiError(429, "Слишком много запросов. Повторите позже."),
        "login",
      ),
    ).toBe("Слишком много запросов. Повторите позже.");
    expect(authErrorMessage(new ApiError(429, undefined), "login")).toBe(
      "Слишком много запросов. Повторите позже.",
    );
    expect(authErrorMessage(new ApiError(0, undefined), "login")).toBe(
      "Не удалось подключиться к серверу. Проверьте соединение и попробуйте ещё раз.",
    );
    expect(authErrorMessage(new ApiError(500, "Внутренняя ошибка"), "login")).toBe(
      "Внутренняя ошибка",
    );
    expect(authErrorMessage(new Error("unknown"), "register")).toBe(
      "Не удалось выполнить запрос. Попробуйте ещё раз.",
    );
  });

  it("resetErrorMessage обрабатывает сеть, лимит и неверный токен", () => {
    expect(resetErrorMessage(new ApiError(0, undefined), "request")).toContain(
      "Не удалось подключиться",
    );
    expect(
      resetErrorMessage(new ApiError(429, "Слишком много запросов. Повторите позже."), "request"),
    ).toBe("Слишком много запросов. Повторите позже.");
    expect(resetErrorMessage(new ApiError(429, undefined), "request")).toBe(
      "Слишком много попыток. Попробуйте позже.",
    );
    expect(resetErrorMessage(new ApiError(400, undefined), "confirm")).toBe(
      "Недействительный или просроченный токен",
    );
    expect(
      resetErrorMessage(new ApiError(400, "Недействительный или просроченный токен"), "confirm"),
    ).toBe("Недействительный или просроченный токен");
    expect(resetErrorMessage(new ApiError(422, "Ошибка валидации"), "confirm")).toBe(
      "Ошибка валидации",
    );
    expect(resetErrorMessage(new Error("boom"), "request")).toBe(
      "Не удалось выполнить запрос. Попробуйте ещё раз.",
    );
  });
});

describe("хранилище токена", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("без window безопасно возвращает null и ничего не делает", () => {
    expect(getStoredToken()).toBeNull();
    expect(() => setStoredToken("token")).not.toThrow();
    expect(() => clearStoredToken()).not.toThrow();
  });

  it("сохраняет, читает и удаляет токен через localStorage", () => {
    const store = new Map<string, string>();
    const localStorage = {
      getItem: vi.fn((key: string) => store.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => store.set(key, value)),
      removeItem: vi.fn((key: string) => store.delete(key)),
    };
    vi.stubGlobal("window", { localStorage });

    setStoredToken("jwt-token");
    expect(localStorage.setItem).toHaveBeenCalledWith(ACCESS_TOKEN_KEY, "jwt-token");
    expect(getStoredToken()).toBe("jwt-token");
    clearStoredToken();
    expect(localStorage.removeItem).toHaveBeenCalledWith(ACCESS_TOKEN_KEY);
    expect(getStoredToken()).toBeNull();
  });

  it("переживает исключения localStorage", () => {
    const localStorage = {
      getItem: vi.fn(() => {
        throw new Error("SecurityError");
      }),
      setItem: vi.fn(() => {
        throw new Error("QuotaExceededError");
      }),
      removeItem: vi.fn(() => {
        throw new Error("SecurityError");
      }),
    };
    vi.stubGlobal("window", { localStorage });

    expect(getStoredToken()).toBeNull();
    expect(() => setStoredToken("token")).not.toThrow();
    expect(() => clearStoredToken()).not.toThrow();
  });
});
