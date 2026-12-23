import { test, expect } from "../../fixtures/test";
import { AppShell } from "../../pages/app-shell.page";
import { CatalogPage } from "../../pages/catalog.page";
import { LoginPage } from "../../pages/login.page";
import { RegisterPage } from "../../pages/register.page";
import { TEST_PASSWORD, uniqueEmail, uniqueName } from "../../utils/data";
import { ACCESS_TOKEN_KEY, USER_EMAIL, USER_PASSWORD } from "../../utils/env";

test.describe("UI: регистрация, вход, сессия, права гостя", () => {
  test("регистрация нового пользователя → /catalog, имя в шапке, токен сохранён", async ({ page, api }) => {
    const register = new RegisterPage(page);
    const shell = new AppShell(page);
    const email = uniqueEmail("reg");
    const name = uniqueName("Регистрация");

    await register.open();
    await register.register(name, email, TEST_PASSWORD);
    await register.waitForPath(/\/catalog$/);

    await expect(shell.currentUser).toContainText(name);
    await expect(page.getByTestId("catalog-list")).toBeVisible();

    const token = await page.evaluate((key) => window.localStorage.getItem(key), ACCESS_TOKEN_KEY);
    expect(token, "JWT должен быть сохранён в localStorage").toBeTruthy();
    const me = await api.get("/api/users/me", token as string);
    expect(me.status()).toBe(200);
    expect(await me.json()).toEqual(expect.objectContaining({ name, email, role: "user" }));
  });

  test("вход существующего пользователя через форму → /catalog", async ({ page }) => {
    test.skip(!USER_PASSWORD, "USER_PASSWORD не задан в окружении");
    const login = new LoginPage(page);
    const shell = new AppShell(page);

    await login.open();
    await login.login(USER_EMAIL, USER_PASSWORD);
    await login.waitForPath(/\/catalog$/);

    await expect(page.getByTestId("catalog-list")).toBeVisible();
    await expect(shell.logoutButton).toBeVisible();
    const token = await page.evaluate((key) => window.localStorage.getItem(key), ACCESS_TOKEN_KEY);
    expect(token).toBeTruthy();
  });

  test("неверный пароль → сообщение об ошибке, пользователь остаётся на /login, токен не сохранён", async ({ page, user }) => {
    const login = new LoginPage(page);
    await login.open();
    await login.login(user.email, "WrongPassword123!");
    await expect(login.errorAlert).toBeVisible();
    await expect(login.errorAlert).toContainText(/Неверный email или пароль/i);
    expect(new URL(page.url()).pathname).toBe("/login");
    const token = await page.evaluate((key) => window.localStorage.getItem(key), ACCESS_TOKEN_KEY);
    expect(token).toBeNull();
    await expect(login.submitButton).toBeEnabled();
  });

  test("незарегистрированный e-mail → 401 и сообщение об ошибке", async ({ page }) => {
    const login = new LoginPage(page);
    await login.open();
    await login.login(uniqueEmail("unknown"), TEST_PASSWORD);
    await expect(login.errorAlert).toBeVisible();
    await expect(login.errorAlert).toContainText(/Неверный email или пароль/i);
    expect(new URL(page.url()).pathname).toBe("/login");
  });

  test("регистрация с уже существующим e-mail → ошибка, дубликат не создаётся", async ({ page, user }) => {
    const register = new RegisterPage(page);
    await register.open();
    await register.register(uniqueName("Дубликат"), user.email, TEST_PASSWORD);
    await expect(register.errorAlert).toBeVisible();
    await expect(register.errorAlert).toContainText(/уже существует/i);
    expect(new URL(page.url()).pathname).toBe("/register");
    const token = await page.evaluate((key) => window.localStorage.getItem(key), ACCESS_TOKEN_KEY);
    expect(token).toBeNull();
  });

  test("граница пароля 7/8 символов: 7 — ошибка без запроса, 8 — успешная регистрация", async ({ page }) => {
    const register = new RegisterPage(page);
    const email = uniqueEmail("pwd-boundary");
    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().includes("/api/users/register")) {
        requests.push(request.url());
      }
    });

    await register.open();
    await register.fill(uniqueName("Граница"), email, "1234567");
    await register.submit();

    expect(await register.fieldError("password")).toContain("не менее 8 символов");
    expect(requests).toHaveLength(0);
    expect(new URL(page.url()).pathname).toBe("/register");

    await register.passwordInput.fill("12345678");
    await register.submit();
    await register.waitForPath(/\/catalog$/);
    expect(requests).toHaveLength(1);
  });

  test("валидация формы входа: пустые поля и некорректный e-mail блокируют отправку", async ({ page }) => {
    const login = new LoginPage(page);
    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/users/login")) {
        requests.push(request.url());
      }
    });

    await login.open();
    await login.submit();
    expect(await login.fieldError("email")).toContain("Введите e-mail");
    expect(await login.fieldError("password")).toContain("Введите пароль");
    expect(await login.emailAriaInvalid()).toBe("true");
    expect(requests).toHaveLength(0);

    await login.fill("not-an-email", "secret");
    await login.submit();
    expect(await login.fieldError("email")).toContain("корректный e-mail");
    expect(requests).toHaveLength(0);
  });

  test("выход: токен удалён, редирект на /login, защищённый маршрут недоступен", async ({ page, user }) => {
    const shell = new AppShell(page);
    const login = new LoginPage(page);
    await login.open();
    await login.login(user.email, user.password);
    await login.waitForPath(/\/catalog$/);
    await expect(shell.currentUser).toContainText(user.name);

    await shell.logout();
    await page.waitForURL(/\/login(\?.*)?$/);
    expect(new URL(page.url()).pathname).toBe("/login");
    const token = await page.evaluate((key) => window.localStorage.getItem(key), ACCESS_TOKEN_KEY);
    expect(token).toBeNull();

    await page.goto("/history");
    await page.waitForURL(/\/login\?next=%2Fhistory$/);
    expect(new URL(page.url()).pathname).toBe("/login");
    expect(new URL(page.url()).searchParams.get("next")).toBe("/history");
  });

  test("неавторизованный пользователь перенаправляется на /login?next= для защищённых страниц", async ({ page }) => {
    for (const target of ["/generator", "/history", "/profile", "/admin"]) {
      await page.goto(target);
      await page.waitForURL(new RegExp(`/login\\?next=${encodeURIComponent(target).replace(/\//g, "%2F")}$`));
      expect(new URL(page.url()).pathname).toBe("/login");
      expect(new URL(page.url()).searchParams.get("next")).toBe(target);
      await expect(page.getByTestId("login-form")).toBeVisible();
    }
  });

  test("после входа учитывается безопасный ?next= и выполняется возврат на исходную страницу", async ({ page, user }) => {
    const login = new LoginPage(page);
    await page.goto("/generator");
    await page.waitForURL(/\/login\?next=%2Fgenerator$/);
    await login.login(user.email, user.password);
    await login.waitForPath(/\/generator$/);
    await expect(page.getByTestId("generator-page")).toBeVisible();
  });

  test("серверная ошибка 429 при входе: понятное сообщение, кнопка снова активна", async ({ page }) => {
    const login = new LoginPage(page);
    await page.route("**/api/users/login", (route) =>
      route.fulfill({
        status: 429,
        contentType: "application/json",
        body: JSON.stringify({ detail: "Слишком много запросов. Повторите позже." }),
      }),
    );
    await login.open();
    await login.login(USER_EMAIL || "user@example.com", TEST_PASSWORD);
    await expect(login.errorAlert).toBeVisible();
    await expect(login.errorAlert).toContainText("Слишком много запросов");
    await expect(login.submitButton).toBeEnabled();
    expect(new URL(page.url()).pathname).toBe("/login");
    await page.unroute("**/api/users/login");
  });

  test("восстановление пароля: запрос всегда 202 → успех и переход к форме нового пароля", async ({ page }) => {
    await page.goto("/forgot-password");
    await page.getByTestId("forgot-email").fill(uniqueEmail("forgot"));
    await page.getByTestId("forgot-submit").click();
    await expect(page.getByTestId("forgot-success")).toBeVisible();
    await expect(page.getByTestId("forgot-success")).toContainText(/письмо отправлено|аккаунт/i);
    await expect(page.getByTestId("forgot-confirm-link")).toBeVisible();
    await page.getByTestId("forgot-confirm-link").click();
    await page.waitForURL(/\/reset-password$/);
    await expect(page.getByTestId("reset-form")).toBeVisible();
    await expect(page.getByTestId("reset-token")).toBeVisible();
  });

  test("форма нового пароля: валидация токена, длины и совпадения паролей без отправки запроса", async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/users/password-reset/confirm")) {
        requests.push(request.url());
      }
    });
    await page.goto("/reset-password?token=short");
    await expect(page.getByTestId("reset-token")).toHaveValue("short");
    await page.getByTestId("reset-new-password").fill("1234567");
    await page.getByTestId("reset-confirm-password").fill("7654321");
    await page.getByTestId("reset-submit").click();

    await expect(page.locator("#reset-token-error")).toContainText("не короче 16");
    await expect(page.locator("#reset-new-password-error")).toContainText("не менее 8");
    await expect(page.locator("#reset-confirm-password-error")).toContainText("не совпадают");
    expect(requests).toHaveLength(0);
  });

  test("невалидный токен сброса пароля: серверная ошибка отображается в reset-error", async ({ page }) => {
    await page.goto("/reset-password");
    await page.getByTestId("reset-token").fill("invalid-token-1234567890");
    await page.getByTestId("reset-new-password").fill("NewPassword123!");
    await page.getByTestId("reset-confirm-password").fill("NewPassword123!");
    await page.getByTestId("reset-submit").click();
    await expect(page.getByTestId("reset-error")).toBeVisible();
    await expect(page.getByTestId("reset-form")).toBeVisible();
  });
});
