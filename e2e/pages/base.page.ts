import { Locator, Page } from "@playwright/test";

/** Базовый Page Object: только навигация и чтение состояния, без assertions. */
export abstract class BasePage {
  constructor(protected readonly page: Page) {}

  async goto(path: string): Promise<void> {
    await this.page.goto(path);
  }

  async waitForPath(pattern: string | RegExp): Promise<void> {
    await this.page.waitForURL(pattern);
  }

  async waitForFonts(): Promise<void> {
    await this.page.evaluate(async () => {
      await document.fonts.ready;
    });
  }

  byTestId(testId: string): Locator {
    return this.page.getByTestId(testId);
  }

  get currentPath(): string {
    return new URL(this.page.url()).pathname;
  }

  get currentSearch(): string {
    return new URL(this.page.url()).search;
  }

  async reload(): Promise<void> {
    await this.page.reload();
  }
}
