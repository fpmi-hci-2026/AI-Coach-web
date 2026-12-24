import { Locator, Page } from "@playwright/test";
import { BasePage } from "./base.page";
import { WorkoutPage } from "./workout.page";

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

  async open(): Promise<this> {
    await this.goto("/history");
    return this;
  }

  async toggle(workoutId: number): Promise<this> {
    await this.toggleButton(workoutId).click();
    return this;
  }

  async selectPeriod(days: number): Promise<this> {
    await this.periodSelect.selectOption(String(days));
    return this;
  }

  async nextPage(): Promise<this> {
    await this.nextButton.click();
    return this;
  }

  async prevPage(): Promise<this> {
    await this.prevButton.click();
    return this;
  }

  async retry(): Promise<this> {
    await this.retryButton.click();
    return this;
  }

  async retryStats(): Promise<this> {
    await this.statsRetryButton.click();
    return this;
  }

  async openWorkout(workoutId: number): Promise<WorkoutPage> {
    await this.openLink(workoutId).click();
    return new WorkoutPage(this.page);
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

  async waitForList(): Promise<this> {
    await this.cards.first().waitFor({ state: "visible" });
    return this;
  }
}
