import { Locator, Page } from "@playwright/test";
import { BasePage } from "./base.page";

export class ProfilePage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  get loading(): Locator {
    return this.byTestId("profile-loading");
  }

  get errorCard(): Locator {
    return this.byTestId("profile-error");
  }

  get retryButton(): Locator {
    return this.byTestId("profile-retry");
  }

  get account(): Locator {
    return this.byTestId("profile-account");
  }

  get name(): Locator {
    return this.byTestId("profile-name");
  }

  get email(): Locator {
    return this.byTestId("profile-email");
  }

  get role(): Locator {
    return this.byTestId("profile-role");
  }

  get userId(): Locator {
    return this.byTestId("profile-id");
  }

  get currentLevel(): Locator {
    return this.byTestId("profile-current-level");
  }

  get currentEquipment(): Locator {
    return this.byTestId("profile-current-equipment");
  }

  get currentInjuries(): Locator {
    return this.byTestId("profile-current-injuries");
  }

  get form(): Locator {
    return this.byTestId("profile-form");
  }

  get levelSelect(): Locator {
    return this.byTestId("profile-level");
  }

  get levelError(): Locator {
    return this.byTestId("profile-level-error");
  }

  get saveButton(): Locator {
    return this.byTestId("profile-save");
  }

  get resetButton(): Locator {
    return this.byTestId("profile-reset");
  }

  get saveSuccess(): Locator {
    return this.byTestId("profile-save-success");
  }

  get saveError(): Locator {
    return this.byTestId("profile-save-error");
  }

  get diffSummary(): Locator {
    return this.byTestId("profile-diff-summary");
  }

  get equipmentCount(): Locator {
    return this.byTestId("profile-equipment-count");
  }

  get injuriesCount(): Locator {
    return this.byTestId("profile-injuries-count");
  }

  get clearEquipmentButton(): Locator {
    return this.byTestId("profile-equipment-clear");
  }

  get clearInjuriesButton(): Locator {
    return this.byTestId("profile-injuries-clear");
  }

  get metaError(): Locator {
    return this.byTestId("profile-meta-error");
  }

  get metaRetry(): Locator {
    return this.byTestId("profile-meta-retry");
  }

  equipmentChip(slug: string): Locator {
    return this.byTestId(`profile-equipment-${slug}`);
  }

  injuryChip(slug: string): Locator {
    return this.byTestId(`profile-injury-${slug}`);
  }

  async open(): Promise<void> {
    await this.goto("/profile");
  }

  async waitForForm(): Promise<void> {
    await this.saveButton.waitFor({ state: "visible" });
  }

  async selectLevel(level: string): Promise<void> {
    await this.levelSelect.selectOption(level);
  }

  async toggleEquipment(slug: string): Promise<void> {
    await this.equipmentChip(slug).click();
  }

  async toggleInjury(slug: string): Promise<void> {
    await this.injuryChip(slug).click();
  }

  async clearEquipment(): Promise<void> {
    await this.clearEquipmentButton.click();
  }

  async clearInjuries(): Promise<void> {
    await this.clearInjuriesButton.click();
  }

  async save(): Promise<void> {
    await this.saveButton.click();
  }

  async reset(): Promise<void> {
    await this.resetButton.click();
  }

  async levelText(): Promise<string> {
    return (await this.currentLevel.innerText()).trim();
  }

  async equipmentText(): Promise<string> {
    return (await this.currentEquipment.innerText()).trim();
  }

  async injuriesText(): Promise<string> {
    return (await this.currentInjuries.innerText()).trim();
  }

  async nameText(): Promise<string> {
    return (await this.name.innerText()).trim();
  }

  async emailText(): Promise<string> {
    return (await this.email.innerText()).trim();
  }

  async roleText(): Promise<string> {
    return (await this.role.innerText()).trim();
  }

  async userIdText(): Promise<string> {
    return (await this.userId.innerText()).trim();
  }

  async diffText(): Promise<string> {
    return (await this.diffSummary.innerText()).trim();
  }

  async saveSuccessText(): Promise<string> {
    return (await this.saveSuccess.innerText()).trim();
  }

  async saveErrorText(): Promise<string> {
    return (await this.saveError.innerText()).trim();
  }

  async equipmentCountValue(): Promise<string> {
    return (await this.equipmentCount.innerText()).trim();
  }

  async injuriesCountValue(): Promise<string> {
    return (await this.injuriesCount.innerText()).trim();
  }

  async isSaveDisabled(): Promise<boolean> {
    return this.saveButton.isDisabled();
  }

  async isChipPressed(slug: string, group: "equipment" | "injuries"): Promise<string | null> {
    const chip = group === "equipment" ? this.equipmentChip(slug) : this.injuryChip(slug);
    return chip.getAttribute("aria-pressed");
  }

  async equipmentOptionsCount(): Promise<number> {
    return this.page.locator('[data-testid^="profile-equipment-"]').count();
  }

  async injuryOptionsCount(): Promise<number> {
    return this.page.locator('[data-testid^="profile-injury-"]').count();
  }

  async hasErrorMessageVisible(): Promise<boolean> {
    return this.errorCard.isVisible();
  }
}
