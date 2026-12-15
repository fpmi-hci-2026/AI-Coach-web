import { ApiError } from "@/lib/api/client";

export type AuthMode = "login" | "register";

function hasServerDetail(detail: unknown): boolean {
  if (detail === undefined || detail === null) {
    return false;
  }
  if (typeof detail === "string") {
    return detail.trim().length > 0;
  }
  return true;
}

export function authErrorMessage(error: unknown, mode: AuthMode): string {
  if (error instanceof ApiError) {
    if (error.status === 401 && mode === "login") {
      return hasServerDetail(error.detail) ? error.message : "Неверный email или пароль";
    }
    if (error.status === 400 && mode === "register") {
      return hasServerDetail(error.detail)
        ? error.message
        : "Пользователь с таким email уже существует";
    }
    if (error.status === 429) {
      return hasServerDetail(error.detail)
        ? error.message
        : "Слишком много запросов. Повторите позже.";
    }
    if (error.status === 0) {
      return "Не удалось подключиться к серверу. Проверьте соединение и попробуйте ещё раз.";
    }
    return error.message;
  }
  return "Не удалось выполнить запрос. Попробуйте ещё раз.";
}
