import { Locator, Page } from "@playwright/test";
import { BasePage } from "./base.page";

export class HistoryPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  get loading(): Locator {
    return this.byTestId("history-loading");
  }

  get errorCard(): Locator {
    return this.byTestId("history-error");
  }

  get retryButton(): Locator {
    return this.byTestId("history-retry");
  }

  get emptyCard(): Locator {
    return this.byTestId("history-empty");
  }

  get emptyGeneratorLink(): Locator {
    return this.byTestId("history-empty-generator-link");
  }

  get list(): Locator {
    return this.byTestId("history-list");
  }

  get cards(): Locator {
    return this.byTestId("history-card");
  }

  get totalLabel(): Locator {
    return this.byTestId("history-total");
  }

  get paginationPage(): Locator {
    return this.byTestId("history-pagination-page");
  }

  get prevButton(): Locator {
    return this.byTestId("history-prev");
  }

  get nextButton(): Locator {
    return this.byTestId("history-next");
  }

  get periodSelect(): Locator {
    return this.byTestId("history-period-select");
  }

  get statsSection(): Locator {
    return this.byTestId("history-stats-section");
  }

  get statsLoading(): Locator {
    return this.byTestId("history-stats-loading");
  }

  get statsError(): Locator {
    return this.byTestId("history-stats-error");
  }

  get statsRetryButton(): Locator {
    return this.byTestId("history-stats-retry");
  }

  get statsGrid(): Locator {
    return this.byTestId("history-stats");
  }

  get muscles(): Locator {
    return this.byTestId("history-muscles");
  }

  toggleButton(workoutId: number): Locator {
    return this.byTestId(`history-toggle-${workoutId}`);
  }

  details(workoutId: number): Locator {
    return this.byTestId(`history-details-${workoutId}`);
  }

  openLink(workoutId: number): Locator {
    return this.byTestId(`history-open-${workoutId}`);
  }

  async open(): Promise<void> {
    await this.goto("/history");
  }

  async toggle(workoutId: number): Promise<void> {
    await this.toggleButton(workoutId).click();
  }

  async selectPeriod(days: number): Promise<void> {
    await this.periodSelect.selectOption(String(days));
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

  async retryStats(): Promise<void> {
    await this.statsRetryButton.click();
  }

  async openWorkout(workoutId: number): Promise<void> {
    await this.openLink(workoutId).click();
  }

  async cardIds(): Promise<number[]> {
    const values = await this.cards.evaluateAll((elements) =>
      elements.map((element) => Number(element.getAttribute("data-workout-id"))),
    );
    return values.filter((value) => Number.isFinite(value));
  }

  async cardCount(): Promise<number> {
    return this.cards.count();
  }

  async cardText(workoutId: number): Promise<string> {
    return (
      await this.page.locator(`[data-testid="history-card"][data-workout-id="${workoutId}"]`).innerText()
    ).trim();
  }

  async detailsText(workoutId: number): Promise<string> {
    return (await this.details(workoutId).innerText()).trim();
  }

  async exerciseTexts(workoutId: number): Promise<string[]> {
    const texts = await this.page
      .locator(`[data-testid^="history-exercise-${workoutId}-"]`)
      .allInnerTexts();
    return texts.map((text) => text.replace(/\s+/g, " ").trim());
  }

  async isExpanded(workoutId: number): Promise<string | null> {
    return this.toggleButton(workoutId).getAttribute("aria-expanded");
  }

  async totalText(): Promise<string> {
    return (await this.totalLabel.innerText()).trim();
  }

  async pageText(): Promise<string> {
    return (await this.paginationPage.innerText()).trim();
  }

  async statText(name: "workouts" | "minutes" | "avg-rating" | "skipped" | "replaced" | "feedback"): Promise<string> {
    return (await this.byTestId(`history-stat-${name}`).innerText()).replace(/\s+/g, " ").trim();
  }

  async musclesText(): Promise<string> {
    return (await this.muscles.innerText()).replace(/\s+/g, " ").trim();
  }

  async errorText(): Promise<string> {
    return (await this.errorCard.innerText()).trim();
  }

  async statsErrorText(): Promise<string> {
    return (await this.statsError.innerText()).trim();
  }

  async isEmptyVisible(): Promise<boolean> {
    return this.emptyCard.isVisible();
  }

  async isPrevDisabled(): Promise<boolean> {
    return this.prevButton.isDisabled();
  }

  async isNextDisabled(): Promise<boolean> {
    return this.nextButton.isDisabled();
  }

  async isErrorVisible(): Promise<boolean> {
    return this.errorCard.isVisible();
  }

  async isStatsErrorVisible(): Promise<boolean> {
    return this.statsError.isVisible();
  }

  async waitForList(): Promise<void> {
    await this.cards.first().waitFor({ state: "visible" });
  }
}
