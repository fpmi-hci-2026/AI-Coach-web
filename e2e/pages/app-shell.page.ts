import { Locator, Page } from "@playwright/test";
import { AdminPage } from "./admin.page";
import { LoginPage } from "./login.page";

export type PrimaryNavItem = "catalog" | "generator" | "history" | "profile" | "assistant";

/** Общие элементы защищённой оболочки: шапка, навигация, выход. */
export class AppShell {
  constructor(private readonly page: Page) {}

  get currentUser(): Locator {
    return this.page.getByTestId("current-user");
  }

  get logoutButton(): Locator {
    return this.page.getByTestId("logout-button");
  }

  get headerAdminLink(): Locator {
    return this.page.getByTestId("header-admin-link");
  }

  get skipLink(): Locator {
    return this.page.getByRole("link", { name: "Перейти к основному содержимому" });
  }

  desktopNav(item: PrimaryNavItem | "admin"): Locator {
    return this.page.getByTestId(`desktop-nav-${item}`);
  }

  mobileNav(item: PrimaryNavItem): Locator {
    return this.page.getByTestId(`mobile-nav-${item}`);
  }

  mobileNavLinks(): Locator {
    return this.page.locator(".mobile-nav__link");
  }

  async logout(): Promise<LoginPage> {
    await this.logoutButton.click();
    return new LoginPage(this.page);
  }

  async openDesktopNav(item: PrimaryNavItem | "admin"): Promise<this> {
    await this.desktopNav(item).click();
    return this;
  }

  async openMobileNav(item: PrimaryNavItem): Promise<this> {
    await this.mobileNav(item).click();
    return this;
  }

  async openAdminFromHeader(): Promise<AdminPage> {
    await this.headerAdminLink.click();
    return new AdminPage(this.page);
  }

  async currentUserName(): Promise<string> {
    return (await this.currentUser.innerText()).trim();
  }
}
