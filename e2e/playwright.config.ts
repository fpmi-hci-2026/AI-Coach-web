import { defineConfig, devices } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import {
  ACTION_TIMEOUT,
  API_URL,
  BASE_URL,
  EXPECT_TIMEOUT,
  IS_CI,
  TEST_TIMEOUT,
} from "./utils/env";

fs.mkdirSync(path.resolve(__dirname, "test-results"), { recursive: true });

export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results/artifacts",
  fullyParallel: true,
  forbidOnly: IS_CI,
  // CI: 1 ретрай для анализа flaky; локально 0, чтобы нестабильность была видна сразу.
  retries: IS_CI ? 1 : 0,
  workers: IS_CI ? 2 : undefined,
  timeout: TEST_TIMEOUT,
  expect: {
    timeout: EXPECT_TIMEOUT,
    toHaveScreenshot: {
      animations: "disabled",
      caret: "hide",
      maxDiffPixelRatio: 0.02,
    },
  },
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
    ["junit", { outputFile: "test-results/junit.xml" }],
    ["json", { outputFile: "test-results/results.json" }],
  ],
  use: {
    baseURL: BASE_URL,
    actionTimeout: ACTION_TIMEOUT,
    navigationTimeout: 30000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    locale: "ru-RU",
    timezoneId: "Europe/Moscow",
    reducedMotion: "reduce",
    testIdAttribute: "data-testid",
  },
  projects: [
    {
      name: "setup",
      testMatch: /setup\/.*\.setup\.ts/,
      use: { baseURL: API_URL, trace: "off", screenshot: "off", video: "off" },
    },
    {
      name: "api",
      testMatch: /api\/.*\.spec\.ts/,
      use: { baseURL: API_URL, trace: "off", screenshot: "off", video: "off" },
    },
    {
      name: "desktop-chromium",
      testMatch: /ui\/.*\.spec\.ts/,
      testIgnore: /ui\/mobile.*\.spec\.ts/,
      dependencies: ["setup"],
      use: {
        ...devices["Desktop Chrome"],
        baseURL: BASE_URL,
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "desktop-firefox",
      testMatch: /ui\/.*\.spec\.ts/,
      testIgnore: /ui\/mobile.*\.spec\.ts/,
      dependencies: ["setup"],
      use: {
        ...devices["Desktop Firefox"],
        baseURL: BASE_URL,
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "mobile-chromium",
      testMatch: /ui\/mobile.*\.spec\.ts/,
      dependencies: ["setup"],
      use: {
        ...devices["Desktop Chrome"],
        baseURL: BASE_URL,
        viewport: { width: 375, height: 812 },
      },
    },
    {
      name: "mobile-firefox",
      testMatch: /ui\/mobile.*\.spec\.ts/,
      dependencies: ["setup"],
      use: {
        ...devices["Desktop Firefox"],
        baseURL: BASE_URL,
        viewport: { width: 375, height: 812 },
      },
    },
  ],
});
