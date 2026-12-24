import { test, expect } from "../../fixtures/test";
import { AppShell } from "../../pages/app-shell.page";

test.describe("UI: адаптивность и мобильная навигация 375×812 @mobile", () => {
  test("мобильная нижняя навигация: 5 пунктов, desktop-навигация скрыта, переходы работают", async ({ page, user, loginAs }) => {
    const shell = new AppShell(page);
    await loginAs(user.token, "/catalog");
    await expect(page.getByTestId("catalog-list")).toBeVisible();

    await expect(shell.mobileNavLinks()).toHaveCount(5);
    await expect(shell.mobileNav("catalog")).toBeVisible();
    await expect(shell.desktopNav("catalog")).toBeHidden();
    await expect(shell.mobileNav("catalog")).toHaveAttribute("aria-current", "page");

    const targets: Array<[Parameters<AppShell["openMobileNav"]>[0], RegExp, string]> = [
      ["generator", /\/generator$/, "generator-page"],
      ["history", /\/history$/, "history-page"],
      ["profile", /\/profile$/, "profile-page"],
      ["assistant", /\/assistant$/, "assistant-page"],
      ["catalog", /\/catalog$/, "catalog-list"],
    ];
    for (const [item, urlPattern, testId] of targets) {
      await shell.openMobileNav(item);
      await page.waitForURL(urlPattern);
      await expect(page.getByTestId(testId)).toBeVisible();
      await expect(shell.mobileNav(item)).toHaveAttribute("aria-current", "page");
    }
  });

  test("мобильный админ: ссылка в шапке видна и ведёт в /admin, desktop-nav-admin скрыт", async ({ page, adminToken, loginAs }) => {
    const shell = new AppShell(page);
    await loginAs(adminToken, "/catalog");
    await expect(page.getByTestId("catalog-list")).toBeVisible();

    await expect(shell.headerAdminLink).toBeVisible();
    await expect(shell.desktopNav("admin")).toBeHidden();
    const box = await shell.headerAdminLink.boundingBox();
    expect(box).not.toBeNull();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);

    const admin = await shell.openAdminFromHeader();
    await admin.waitForPath(/\/admin$/);
    await admin.waitForOverview();
    await expect(page.getByTestId("admin-page")).toBeVisible();
    await expect(page.getByTestId("admin-stats")).toBeVisible();
  });

  test("375×812: нет горизонтального скролла на ключевых экранах", async ({ page, user, loginAs }) => {
    const pages: Array<[string, string]> = [
      ["/catalog", "catalog-list"],
      ["/generator", "generator-form"],
      ["/history", "history-page"],
      ["/profile", "profile-form"],
      ["/assistant", "assistant-page"],
    ];
    await loginAs(user.token, "/catalog");
    for (const [path, testId] of pages) {
      await page.goto(path);
      await expect(page.getByTestId(testId)).toBeVisible();
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(metrics.innerWidth, `${path}: viewport`).toBe(375);
      expect(metrics.scrollWidth, `${path}: горизонтальный скролл`).toBeLessThanOrEqual(metrics.innerWidth + 1);
    }
  });

  test("тач-цели мобильной навигации и основных кнопок не меньше 44px", async ({ page, user, loginAs }) => {
    const shell = new AppShell(page);
    await loginAs(user.token, "/catalog");
    await expect(page.getByTestId("catalog-list")).toBeVisible();

    const navBoxes = await shell.mobileNavLinks().evaluateAll((elements) =>
      elements.map((element) => {
        const rect = element.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      }),
    );
    expect(navBoxes).toHaveLength(5);
    for (const box of navBoxes) {
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
    }

    for (const testId of ["catalog-search-submit", "logout-button", "catalog-reset"]) {
      const box = await page.getByTestId(testId).boundingBox();
      expect(box, `${testId} должен быть видим`).not.toBeNull();
      expect(box?.height ?? 0, `${testId}: высота`).toBeGreaterThanOrEqual(44);
    }
  });

  test("мобильный экран входа: форма помещается в 375×812, поля и кнопка видимы", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByTestId("login-form")).toBeVisible();
    for (const testId of ["login-email", "login-password", "login-submit"]) {
      const box = await page.getByTestId(testId).boundingBox();
      expect(box, `${testId}`).not.toBeNull();
      expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(376);
    }
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
  });
});
