import { Locator, Page } from "@playwright/test";
import { BasePage } from "./base.page";
import { EquipmentMode, InjuriesMode } from "../utils/data";

export class GeneratorPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  get form(): Locator {
    return this.byTestId("generator-form");
  }

  get submitButton(): Locator {
    return this.byTestId("generator-submit");
  }

  get resetButton(): Locator {
    return this.byTestId("generator-reset");
  }

  get generateError(): Locator {
    return this.byTestId("generator-error");
  }

  get metaLoading(): Locator {
    return this.byTestId("generator-meta-loading");
  }

  get metaError(): Locator {
    return this.byTestId("generator-meta-error");
  }

  get metaRetry(): Locator {
    return this.byTestId("generator-meta-retry");
  }

  get musclesCount(): Locator {
    return this.byTestId("generator-muscles-count");
  }

  get musclesError(): Locator {
    return this.byTestId("generator-muscles-error");
  }

  get durationInput(): Locator {
    return this.byTestId("generator-duration");
  }

  get durationError(): Locator {
    return this.byTestId("generator-duration-error");
  }

  get levelSelect(): Locator {
    return this.byTestId("generator-level");
  }

  get levelError(): Locator {
    return this.byTestId("generator-level-error");
  }

  get equipmentError(): Locator {
    return this.byTestId("generator-equipment-error");
  }

  get injuriesError(): Locator {
    return this.byTestId("generator-injuries-error");
  }

  get loading(): Locator {
    return this.byTestId("generator-loading");
  }

  get result(): Locator {
    return this.byTestId("generator-result");
  }

  get emptyState(): Locator {
    return this.byTestId("generator-empty");
  }

  get plan(): Locator {
    return this.byTestId("generator-plan");
  }

  get cooldown(): Locator {
    return this.byTestId("generator-cooldown");
  }

  get startWorkoutLink(): Locator {
    return this.byTestId("generator-start-workout");
  }

  get lastWorkoutCard(): Locator {
    return this.byTestId("generator-last-workout");
  }

  get lastWorkoutLink(): Locator {
    return this.byTestId("generator-last-workout-link");
  }

  get safetyPanel(): Locator {
    return this.byTestId("generator-safety-panel");
  }

  get safetyInjuries(): Locator {
    return this.byTestId("generator-safety-injuries");
  }

  get safetyFlags(): Locator {
    return this.byTestId("generator-safety-flags");
  }

  get safetyExcluded(): Locator {
    return this.byTestId("generator-safety-excluded");
  }

  get xaiModal(): Locator {
    return this.byTestId("xai-modal");
  }

  get xaiModalText(): Locator {
    return this.byTestId("xai-modal-text");
  }

  get xaiModalClose(): Locator {
    return this.byTestId("xai-modal-close");
  }

  get xaiModalOk(): Locator {
    return this.byTestId("xai-modal-ok");
  }

  muscleChip(slug: string): Locator {
    return this.byTestId(`generator-muscle-${slug}`);
  }

  equipmentMode(mode: EquipmentMode): Locator {
    return this.byTestId(`generator-equipment-mode-${mode}`);
  }

  equipmentChip(slug: string): Locator {
    return this.byTestId(`generator-equipment-${slug}`);
  }

  injuriesMode(mode: InjuriesMode): Locator {
    return this.byTestId(`generator-injuries-mode-${mode}`);
  }

  injuryChip(slug: string): Locator {
    return this.byTestId(`generator-injury-${slug}`);
  }

  planItems(): Locator {
    return this.page.locator('[data-testid^="generator-plan-item-"]');
  }

  planItem(itemId: number): Locator {
    return this.byTestId(`generator-plan-item-${itemId}`);
  }

  planXaiButton(itemId: number): Locator {
    return this.byTestId(`generator-plan-xai-${itemId}`);
  }

  cooldownItems(): Locator {
    return this.page.locator('[data-testid^="generator-cooldown-item-"]');
  }

  async open(): Promise<this> {
    await this.goto("/generator");
    return this;
  }

  /** Дождаться, пока справочники загрузятся и кнопка генерации станет активной. */
  async waitForReady(): Promise<this> {
    await this.submitButton.waitFor({ state: "visible" });
    await this.page.waitForFunction(() => {
      const button = document.querySelector<HTMLButtonElement>('[data-testid="generator-submit"]');
      return Boolean(button && !button.disabled);
    });
    return this;
  }

  async selectMuscle(slug: string): Promise<this> {
    await this.muscleChip(slug).click();
    return this;
  }

  async selectMuscles(slugs: string[]): Promise<this> {
    for (const slug of slugs) {
      await this.selectMuscle(slug);
    }
    return this;
  }

  async setDuration(minutes: string | number): Promise<this> {
    await this.durationInput.fill(String(minutes));
    return this;
  }

  async selectLevel(level: string): Promise<this> {
    await this.levelSelect.selectOption(level);
    return this;
  }

  async chooseEquipmentMode(mode: EquipmentMode): Promise<this> {
    await this.equipmentMode(mode).check();
    return this;
  }

  async chooseInjuriesMode(mode: InjuriesMode): Promise<this> {
    await this.injuriesMode(mode).check();
    return this;
  }

  async toggleEquipment(slug: string): Promise<this> {
    await this.equipmentChip(slug).click();
    return this;
  }

  async toggleInjury(slug: string): Promise<this> {
    await this.injuryChip(slug).click();
    return this;
  }

  async submit(): Promise<this> {
    await this.submitButton.click();
    return this;
  }

  async resetForm(): Promise<this> {
    await this.resetButton.click();
    return this;
  }

  async openXaiForPlanItem(itemId: number): Promise<this> {
    await this.planXaiButton(itemId).click();
    return this;
  }

  async closeXaiByButton(): Promise<this> {
    await this.xaiModalClose.click();
    return this;
  }

  async closeXaiByOk(): Promise<this> {
    await this.xaiModalOk.click();
    return this;
  }

  async pressEscape(): Promise<this> {
    await this.page.keyboard.press("Escape");
    return this;
  }

  async waitForPlan(): Promise<this> {
    await this.planItems().first().waitFor({ state: "visible" });
    return this;
  }

  async planItemIds(): Promise<number[]> {
    const ids = await this.planItems().evaluateAll((elements) =>
      elements.map((element) => element.getAttribute("data-testid") ?? ""),
    );
    return ids
      .map((testId) => Number(testId.replace("generator-plan-item-", "")))
      .filter((value) => Number.isFinite(value));
  }

  async planTitles(): Promise<string[]> {
    const titles = await this.planItems().locator("h4").allInnerTexts();
    return titles.map((title) => title.trim());
  }

  async cooldownCount(): Promise<number> {
    return this.cooldownItems().count();
  }

  async musclesCountValue(): Promise<string> {
    return (await this.musclesCount.innerText()).trim();
  }

  async musclesErrorText(): Promise<string> {
    return (await this.musclesError.innerText()).trim();
  }

  async durationErrorText(): Promise<string> {
    return (await this.durationError.innerText()).trim();
  }

  async equipmentErrorText(): Promise<string> {
    return (await this.equipmentError.innerText()).trim();
  }

  async injuriesErrorText(): Promise<string> {
    return (await this.injuriesError.innerText()).trim();
  }

  async generateErrorText(): Promise<string> {
    return (await this.generateError.innerText()).trim();
  }

  async safetyInjuriesText(): Promise<string> {
    return (await this.safetyInjuries.innerText()).trim();
  }

  async safetyFlagsText(): Promise<string> {
    return (await this.safetyFlags.innerText()).trim();
  }

  async safetyExcludedText(): Promise<string> {
    return (await this.safetyExcluded.innerText()).trim();
  }

  async xaiText(): Promise<string> {
    return (await this.xaiModalText.innerText()).trim();
  }

  async isXaiModalVisible(): Promise<boolean> {
    return this.xaiModal.isVisible();
  }

  async isPlanEmptyVisible(): Promise<boolean> {
    return this.byTestId("generator-plan-empty").isVisible();
  }

  async startWorkoutHref(): Promise<string | null> {
    return this.startWorkoutLink.getAttribute("href");
  }

  async lastWorkoutLinkHref(): Promise<string | null> {
    return this.lastWorkoutLink.getAttribute("href");
  }

  async isLastWorkoutCardVisible(): Promise<boolean> {
    return this.lastWorkoutCard.isVisible();
  }

  async storedLastWorkoutId(): Promise<string | null> {
    return this.page.evaluate(() => window.localStorage.getItem("ai-coach.last_workout_id"));
  }

  async activeTestId(): Promise<string | null> {
    return this.page.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? null);
  }

  async isMusclePressed(slug: string): Promise<string | null> {
    return this.muscleChip(slug).getAttribute("aria-pressed");
  }

  async muscleChipCount(): Promise<number> {
    return this.page.locator('[data-testid^="generator-muscle-"]').count();
  }
}
