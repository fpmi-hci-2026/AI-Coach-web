import { Locator, Page } from "@playwright/test";
import { BasePage } from "./base.page";

export class WorkoutPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  get activeExercise(): Locator {
    return this.byTestId("workout-active-exercise");
  }

  get exerciseTitle(): Locator {
    return this.byTestId("workout-exercise-title");
  }

  get itemStatus(): Locator {
    return this.byTestId("workout-item-status");
  }

  get ratingSelect(): Locator {
    return this.byTestId("workout-rating-select");
  }

  get ratingSubmit(): Locator {
    return this.byTestId("workout-rating-submit");
  }

  get skipButton(): Locator {
    return this.byTestId("workout-skip");
  }

  get replaceButton(): Locator {
    return this.byTestId("workout-replace");
  }

  get feedbackSuccess(): Locator {
    return this.byTestId("workout-feedback-success");
  }

  get feedbackError(): Locator {
    return this.byTestId("workout-feedback-error");
  }

  get replaceSuccess(): Locator {
    return this.byTestId("workout-replace-success");
  }

  get replaceError(): Locator {
    return this.byTestId("workout-replace-error");
  }

  get timerDisplay(): Locator {
    return this.byTestId("workout-timer-display");
  }

  get timerStatus(): Locator {
    return this.byTestId("workout-timer-status");
  }

  get timerStart(): Locator {
    return this.byTestId("workout-timer-start");
  }

  get timerPause(): Locator {
    return this.byTestId("workout-timer-pause");
  }

  get timerReset(): Locator {
    return this.byTestId("workout-timer-reset");
  }

  get progressText(): Locator {
    return this.byTestId("workout-progress-text");
  }

  get prevSlotButton(): Locator {
    return this.byTestId("workout-prev-slot");
  }

  get nextSlotButton(): Locator {
    return this.byTestId("workout-next-slot");
  }

  get completeButton(): Locator {
    return this.byTestId("workout-complete");
  }

  get loading(): Locator {
    return this.byTestId("workout-loading");
  }

  get errorCard(): Locator {
    return this.byTestId("workout-error");
  }

  get retryButton(): Locator {
    return this.byTestId("workout-retry");
  }

  get invalidIdCard(): Locator {
    return this.byTestId("workout-invalid-id");
  }

  get emptyCard(): Locator {
    return this.byTestId("workout-empty");
  }

  get xaiBox(): Locator {
    return this.byTestId("workout-xai");
  }

  slot(index: number): Locator {
    return this.byTestId(`workout-slot-${index}`);
  }

  slots(): Locator {
    return this.page.locator('[data-testid^="workout-slot-"]');
  }

  async open(workoutId: number | string): Promise<void> {
    await this.goto(`/workout/${workoutId}`);
  }

  async waitForLoaded(): Promise<void> {
    await this.activeExercise.waitFor({ state: "visible" });
  }

  async selectRating(rating: number): Promise<void> {
    await this.ratingSelect.selectOption(String(rating));
  }

  async submitRating(): Promise<void> {
    await this.ratingSubmit.click();
  }

  async rate(rating: number): Promise<void> {
    await this.selectRating(rating);
    await this.submitRating();
  }

  async skip(): Promise<void> {
    await this.skipButton.click();
  }

  async replace(): Promise<void> {
    await this.replaceButton.click();
  }

  async nextSlot(): Promise<void> {
    await this.nextSlotButton.click();
  }

  async prevSlot(): Promise<void> {
    await this.prevSlotButton.click();
  }

  async selectSlot(index: number): Promise<void> {
    await this.slot(index).click();
  }

  async startTimer(): Promise<void> {
    await this.timerStart.click();
  }

  async pauseTimer(): Promise<void> {
    await this.timerPause.click();
  }

  async resetTimer(): Promise<void> {
    await this.timerReset.click();
  }

  async complete(): Promise<void> {
    await this.completeButton.click();
  }

  async retry(): Promise<void> {
    await this.retryButton.click();
  }

  async activeItemId(): Promise<number> {
    return Number(await this.activeExercise.getAttribute("data-workout-item-id"));
  }

  async activeTitle(): Promise<string> {
    return (await this.exerciseTitle.innerText()).trim();
  }

  async statusText(): Promise<string> {
    return (await this.itemStatus.innerText()).trim();
  }

  async timerText(): Promise<string> {
    return (await this.timerDisplay.innerText()).trim();
  }

  async timerStatusText(): Promise<string> {
    return (await this.timerStatus.innerText()).trim();
  }

  async feedbackSuccessText(): Promise<string> {
    return (await this.feedbackSuccess.innerText()).trim();
  }

  async feedbackErrorText(): Promise<string> {
    return (await this.feedbackError.innerText()).trim();
  }

  async replaceSuccessText(): Promise<string> {
    return (await this.replaceSuccess.innerText()).trim();
  }

  async replaceErrorText(): Promise<string> {
    return (await this.replaceError.innerText()).trim();
  }

  async errorText(): Promise<string> {
    return (await this.errorCard.innerText()).trim();
  }

  async progressLabel(): Promise<string> {
    return (await this.progressText.innerText()).trim();
  }

  async slotCount(): Promise<number> {
    return this.slots().count();
  }

  async slotItemIds(): Promise<number[]> {
    const values = await this.slots().evaluateAll((elements) =>
      elements.map((element) => Number(element.getAttribute("data-workout-item-id"))),
    );
    return values;
  }

  async isPrevDisabled(): Promise<boolean> {
    return this.prevSlotButton.isDisabled();
  }

  async isNextDisabled(): Promise<boolean> {
    return this.nextSlotButton.isDisabled();
  }

  async isRatingSubmitDisabled(): Promise<boolean> {
    return this.ratingSubmit.isDisabled();
  }

  async isTimerPauseDisabled(): Promise<boolean> {
    return this.timerPause.isDisabled();
  }

  async isWorkoutErrorVisible(): Promise<boolean> {
    return this.errorCard.isVisible();
  }

  async isInvalidIdVisible(): Promise<boolean> {
    return this.invalidIdCard.isVisible();
  }

  async isReplaceSuccessVisible(): Promise<boolean> {
    return this.replaceSuccess.isVisible();
  }

  async isReplaceErrorVisible(): Promise<boolean> {
    return this.replaceError.isVisible();
  }

  async xaiText(): Promise<string> {
    return (await this.xaiBox.innerText()).trim();
  }
}
