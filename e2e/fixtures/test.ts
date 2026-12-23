import { test as base, expect } from "@playwright/test";
import { ApiClient, TestUser } from "../utils/api-client";
import { ACCESS_TOKEN_KEY } from "../utils/env";

export interface TestFixtures {
  /** Изолированный API-контекст (Playwright request) для подготовки данных и проверки постусловий. */
  api: ApiClient;
  /** Уникальный пользователь, созданный через API для текущего теста. */
  user: TestUser;
  /** JWT seed-администратора. */
  adminToken: string;
  /** Устанавливает JWT в localStorage до первой навигации и открывает указанный путь. */
  loginAs: (token: string, path?: string) => Promise<void>;
}

export const test = base.extend<TestFixtures>({
  api: async ({}, use) => {
    const client = await ApiClient.create();
    await use(client);
    await client.dispose();
  },

  user: async ({ api }, use) => {
    const user = await api.registerUser("ui");
    await use(user);
  },

  adminToken: async ({ api }, use) => {
    const token = await api.adminToken();
    await use(token);
  },

  loginAs: async ({ page }, use) => {
    await use(async (token: string, targetPath = "/catalog") => {
      await page.addInitScript(
        ([key, value]) => {
          window.localStorage.setItem(key, value);
        },
        [ACCESS_TOKEN_KEY, token],
      );
      await page.goto(targetPath);
    });
  },
});

export { expect };
