import { APIRequestContext, test as setup, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import {
  ACCESS_TOKEN_KEY,
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  ADMIN_STORAGE_STATE,
  BASE_URL,
  USER_EMAIL,
  USER_PASSWORD,
  USER_STORAGE_STATE,
} from "../../utils/env";

async function saveStorageState(
  request: APIRequestContext,
  email: string,
  password: string,
  file: string,
): Promise<void> {
  expect(password, "ADMIN_PASSWORD/USER_PASSWORD должны быть заданы в окружении").not.toBe("");
  const response = await request.post("/api/users/login", {
    form: { username: email, password },
  });
  expect(response.status(), `Логин ${email} должен вернуть 200`).toBe(200);
  const body = (await response.json()) as { access_token: string; token_type: string };
  expect(body.token_type.toLowerCase()).toBe("bearer");

  const state = {
    cookies: [],
    origins: [
      {
        origin: BASE_URL,
        localStorage: [{ name: ACCESS_TOKEN_KEY, value: body.access_token }],
      },
    ],
  };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(state, null, 2), "utf8");
}

setup("подготовить storageState администратора и пользователя", async ({ request }) => {
  await saveStorageState(request, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_STORAGE_STATE);
  await saveStorageState(request, USER_EMAIL, USER_PASSWORD, USER_STORAGE_STATE);
});
