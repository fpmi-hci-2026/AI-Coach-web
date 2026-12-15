import { ApiError } from "@/lib/api/client";

export type AuthMode = "login" | "register";

export function authErrorMessage(error: unknown, mode: AuthMode): string {
  if (error instanceof ApiError) {
    if (error.status === 401 && mode === "login") {
      return "Неверный e-mail или пароль";
    }
    if (error.status === 400 && mode === "register") {
      return error.detail !== undefined && error.detail !== null && error.detail !== ""
        ? error.message
        : "Пользователь с таким e-mail уже существует";
    }
    if (error.status === 429) {
      return "Слишком много попыток. Повторите позже.";
    }
    if (error.status === 0) {
      return "Не удалось подключиться к серверу. Проверьте соединение и попробуйте ещё раз.";
    }
    return error.message;
  }
  return "Не удалось выполнить запрос. Попробуйте ещё раз.";
}
