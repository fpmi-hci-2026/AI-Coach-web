import { Locator, Page } from "@playwright/test";
import { BasePage } from "./base.page";

export type CatalogFilter = "body_part" | "equipment" | "level" | "type";

export class CatalogPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  get searchInput(): Locator {
    return this.byTestId("catalog-search");
  }

  get searchSubmit(): Locator {
    return this.byTestId("catalog-search-submit");
  }

  get resetButton(): Locator {
    return this.byTestId("catalog-reset");
  }

  get totalText(): Locator {
    return this.byTestId("catalog-total");
  }

  get pageText(): Locator {
    return this.byTestId("catalog-page");
  }

  get list(): Locator {
    return this.byTestId("catalog-list");
  }

  get cards(): Locator {
    return this.byTestId("catalog-card");
  }

  get loading(): Locator {
    return this.byTestId("catalog-loading");
  }

  get errorCard(): Locator {
    return this.byTestId("catalog-error");
  }

  get retryButton(): Locator {
    return this.byTestId("catalog-retry");
  }

  get emptyCard(): Locator {
    return this.byTestId("catalog-empty");
  }

  get emptyResetButton(): Locator {
    return this.byTestId("catalog-empty-reset");
  }

  get prevButton(): Locator {
    return this.byTestId("catalog-prev");
  }

  get nextButton(): Locator {
    return this.byTestId("catalog-next");
  }

  get metaWarning(): Locator {
    return this.byTestId("catalog-meta-warning");
  }

  filter(name: CatalogFilter): Locator {
    return this.byTestId(`catalog-filter-${name.replace("_", "-")}`);
  }

  async open(): Promise<void> {
    await this.goto("/catalog");
  }

  async search(query: string): Promise<void> {
    await this.searchInput.fill(query);
    await this.searchSubmit.click();
  }

  async selectFilter(name: CatalogFilter, value: string): Promise<void> {
    await this.filter(name).selectOption(value);
  }

  async resetFilters(): Promise<void> {
    await this.resetButton.click();
  }

  async clickEmptyReset(): Promise<void> {
    await this.emptyResetButton.click();
  }

  async nextPage(): Promise<void> {
    await this.nextButton.click();
  }

  async prevPage(): Promise<void> {
    await this.prevButton.click();
  }

  async retry(): Promise<void> {
    await this.retryButton.click();
  }

  async cardTitles(): Promise<string[]> {
    const titles = await this.cards.locator("h3").allInnerTexts();
    return titles.map((title) => title.trim());
  }

  async cardCount(): Promise<number> {
    return this.cards.count();
  }

  async totalLabel(): Promise<string> {
    return (await this.totalText.innerText()).trim();
  }

  async pageLabel(): Promise<string> {
    return (await this.pageText.innerText()).trim();
  }

  async errorText(): Promise<string> {
    return (await this.errorCard.innerText()).trim();
  }

  async isEmptyVisible(): Promise<boolean> {
    return this.emptyCard.isVisible();
  }

  async isLoadingVisible(): Promise<boolean> {
    return this.loading.isVisible();
  }

  async isPrevDisabled(): Promise<boolean> {
    return this.prevButton.isDisabled();
  }

  async isNextDisabled(): Promise<boolean> {
    return this.nextButton.isDisabled();
  }

  async selectedValue(name: CatalogFilter): Promise<string> {
    return this.filter(name).inputValue();
  }

  async searchValue(): Promise<string> {
    return this.searchInput.inputValue();
  }
}
