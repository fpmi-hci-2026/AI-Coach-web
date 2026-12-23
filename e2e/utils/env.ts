import path from "node:path";
import dotenv from "dotenv";

// Локальный .env (gitignored). В CI переменные приходят из workflow и не перезаписываются.
dotenv.config({ path: path.resolve(__dirname, "..", ".env"), quiet: true } as dotenv.DotenvConfigOptions);

export const E2E_PROFILE = process.env.E2E_PROFILE ?? "local";
export const IS_CI = Boolean(process.env.CI);

export const BASE_URL = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
export const API_URL = (process.env.API_URL ?? "http://localhost:8000").replace(/\/+$/, "");

export const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? "admin@example.com";
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "";
export const USER_EMAIL = process.env.USER_EMAIL ?? "user@example.com";
export const USER_PASSWORD = process.env.USER_PASSWORD ?? "";

export const ACTION_TIMEOUT = Number(process.env.E2E_ACTION_TIMEOUT ?? 15000);
export const EXPECT_TIMEOUT = Number(process.env.E2E_EXPECT_TIMEOUT ?? 7000);
export const TEST_TIMEOUT = Number(process.env.E2E_TEST_TIMEOUT ?? 60000);

export const ACCESS_TOKEN_KEY = "ai-coach.access_token";
export const LAST_WORKOUT_KEY = "ai-coach.last_workout_id";

export const AUTH_DIR = path.resolve(__dirname, "..", ".auth");
export const ADMIN_STORAGE_STATE = path.join(AUTH_DIR, "admin.json");
export const USER_STORAGE_STATE = path.join(AUTH_DIR, "user.json");
