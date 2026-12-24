import { Locator, Page } from "@playwright/test";

/** Базовый Page Object: только навигация и чтение состояния, без assertions. */
export abstract class BasePage {
  constructor(protected readonly page: Page) {}

  async goto(path: string): Promise<this> {
    await this.page.goto(path);
    return this;
  }

  async waitForPath(pattern: string | RegExp): Promise<this> {
    await this.page.waitForURL(pattern);
    return this;
  }

  async waitForFonts(): Promise<this> {
    await this.page.evaluate(async () => {
      await document.fonts.ready;
    });
    return this;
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

  async reload(): Promise<this> {
    await this.page.reload();
    return this;
  }
}
