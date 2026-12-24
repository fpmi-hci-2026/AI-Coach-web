import { Locator, Page } from "@playwright/test";
import { BasePage } from "./base.page";

export type AdminTab =
  | "overview"
  | "injuries"
  | "equipment"
  | "words"
  | "settings"
  | "users"
  | "exercises"
  | "audit";

export type ReferencePrefix = "admin-injury" | "admin-equipment";
export type WeightField = "weight_body" | "weight_equip" | "weight_level";
export type OverviewStat = "users" | "workouts" | "exercises" | "feedback" | "active-settings";

export interface SettingsFormValues {
  name: string;
  weight_body?: string;
  weight_equip?: string;
  weight_level?: string;
  is_active?: boolean;
}

export interface AuditFilters {
  action?: string;
  user_id?: string;
  status?: "" | "success" | "error" | "denied";
}

export class AdminPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  // ---------- Навигация и вкладки ----------

  async open(): Promise<this> {
    await this.goto("/admin");
    return this;
  }

  async waitForOverview(): Promise<this> {
    await this.byTestId("admin-stats").waitFor({ state: "visible" });
    return this;
  }

  tab(tab: AdminTab): Locator {
    return this.byTestId(`admin-tab-${tab}`);
  }

  panel(tab: AdminTab): Locator {
    return this.byTestId(`admin-tabpanel-${tab}`);
  }

  async openTab(tab: AdminTab): Promise<this> {
    await this.tab(tab).click();
    await this.panel(tab).waitFor({ state: "visible" });
    return this;
  }

  async focusTab(tab: AdminTab): Promise<this> {
    await this.tab(tab).focus();
    return this;
  }

  async selectedTabTestId(): Promise<string | null> {
    return this.page.evaluate(() => {
      const selected = document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      return selected?.getAttribute("data-testid") ?? null;
    });
  }

  async focusedTestId(): Promise<string | null> {
    return this.page.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? null);
  }

  // ---------- Обзор ----------

  overviewStat(name: OverviewStat): Locator {
    return this.byTestId(`admin-stat-${name}`);
  }

  get overviewStats(): Locator {
    return this.byTestId("admin-stats");
  }

  get statsError(): Locator {
    return this.byTestId("admin-stats-error");
  }

  get statsRetry(): Locator {
    return this.byTestId("admin-stats-retry");
  }

  get statsRefresh(): Locator {
    return this.byTestId("admin-stats-refresh");
  }

  get statsSettingsWarning(): Locator {
    return this.byTestId("admin-stats-settings-warning");
  }

  async overviewStatText(name: OverviewStat): Promise<string> {
    return (await this.overviewStat(name).innerText()).replace(/\s+/g, " ").trim();
  }

  async refreshStats(): Promise<this> {
    await this.statsRefresh.click();
    return this;
  }

  // ---------- Справочники: ограничения и инвентарь ----------

  referenceRow(prefix: ReferencePrefix, id: number): Locator {
    return this.byTestId(`${prefix}-row-${id}`);
  }

  referenceRows(prefix: ReferencePrefix): Locator {
    return this.page.locator(`[data-testid^="${prefix}-row-"]`);
  }

  referenceNameInput(prefix: ReferencePrefix): Locator {
    return this.byTestId(`${prefix}-name`);
  }

  referenceWordInput(prefix: ReferencePrefix): Locator {
    return this.byTestId(`${prefix}-word`);
  }

  referenceSubmit(prefix: ReferencePrefix): Locator {
    return this.byTestId(`${prefix}-submit`);
  }

  referenceEditButton(prefix: ReferencePrefix, id: number): Locator {
    return this.byTestId(`${prefix}-edit-${id}`);
  }

  referenceDeleteButton(prefix: ReferencePrefix, id: number): Locator {
    return this.byTestId(`${prefix}-delete-${id}`);
  }

  referenceCancelButton(prefix: ReferencePrefix): Locator {
    return this.byTestId(`${prefix}-cancel`);
  }

  referenceError(prefix: ReferencePrefix): Locator {
    return this.byTestId(`${prefix}-error`);
  }

  referenceSuccess(prefix: ReferencePrefix): Locator {
    return this.byTestId(`${prefix}-success`);
  }

  referenceCount(prefix: ReferencePrefix): Locator {
    return this.byTestId(`${prefix}-count`);
  }

  referenceEmpty(prefix: ReferencePrefix): Locator {
    return this.byTestId(`${prefix}-empty`);
  }

  async fillReference(prefix: ReferencePrefix, name: string, word: string): Promise<this> {
    await this.referenceNameInput(prefix).fill(name);
    await this.referenceWordInput(prefix).fill(word);
    return this;
  }

  async submitReference(prefix: ReferencePrefix): Promise<this> {
    await this.referenceSubmit(prefix).click();
    return this;
  }

  async createReference(prefix: ReferencePrefix, name: string, word: string): Promise<this> {
    await this.fillReference(prefix, name, word);
    await this.submitReference(prefix);
    return this;
  }

  async startEditReference(prefix: ReferencePrefix, id: number): Promise<this> {
    await this.referenceEditButton(prefix, id).click();
    return this;
  }

  async deleteReference(prefix: ReferencePrefix, id: number): Promise<this> {
    await this.referenceDeleteButton(prefix, id).click();
    return this;
  }

  async cancelReferenceEdit(prefix: ReferencePrefix): Promise<this> {
    await this.referenceCancelButton(prefix).click();
    return this;
  }

  async referenceRowText(prefix: ReferencePrefix, id: number): Promise<string> {
    return (await this.referenceRow(prefix, id).innerText()).replace(/\s+/g, " ").trim();
  }

  async referenceRowIds(prefix: ReferencePrefix): Promise<number[]> {
    const ids = await this.referenceRows(prefix).evaluateAll((elements) =>
      elements.map((element) => element.getAttribute("data-testid") ?? ""),
    );
    return ids
      .map((testId) => Number(testId.split("-").pop()))
      .filter((value) => Number.isFinite(value));
  }

  async referenceIdByName(prefix: ReferencePrefix, name: string): Promise<number | null> {
    return this.page.evaluate(
      ({ prefix: rowPrefix, target }) => {
        const rows = Array.from(document.querySelectorAll<HTMLElement>(`[data-testid^="${rowPrefix}-row-"]`));
        const row = rows.find((element) => element.innerText.includes(target));
        if (!row) {
          return null;
        }
        const id = row.getAttribute("data-testid")?.split("-").pop();
        return id ? Number(id) : null;
      },
      { prefix, target: name },
    );
  }

  async referenceErrorText(prefix: ReferencePrefix): Promise<string> {
    return (await this.referenceError(prefix).innerText()).replace(/\s+/g, " ").trim();
  }

  async referenceSuccessText(prefix: ReferencePrefix): Promise<string> {
    return (await this.referenceSuccess(prefix).innerText()).replace(/\s+/g, " ").trim();
  }

  async referenceFieldError(prefix: ReferencePrefix, field: "name" | "word"): Promise<string> {
    return (await this.page.locator(`#${prefix}-${field}-error`).innerText()).trim();
  }

  async isReferenceFieldErrorVisible(prefix: ReferencePrefix, field: "name" | "word"): Promise<boolean> {
    return this.page.locator(`#${prefix}-${field}-error`).isVisible();
  }

  // ---------- Слова сложности ----------

  get wordWordInput(): Locator {
    return this.byTestId("admin-word-word");
  }

  get wordModInput(): Locator {
    return this.byTestId("admin-word-mod");
  }

  get wordSubmit(): Locator {
    return this.byTestId("admin-word-submit");
  }

  get wordError(): Locator {
    return this.byTestId("admin-word-error");
  }

  get wordSuccess(): Locator {
    return this.byTestId("admin-word-success");
  }

  wordRow(id: number): Locator {
    return this.byTestId(`admin-word-row-${id}`);
  }

  wordRows(): Locator {
    return this.page.locator('[data-testid^="admin-word-row-"]');
  }

  wordEditButton(id: number): Locator {
    return this.byTestId(`admin-word-edit-${id}`);
  }

  wordDeleteButton(id: number): Locator {
    return this.byTestId(`admin-word-delete-${id}`);
  }

  async fillWord(word: string, mod: string): Promise<this> {
    await this.wordWordInput.fill(word);
    await this.wordModInput.fill(mod);
    return this;
  }

  async submitWord(): Promise<this> {
    await this.wordSubmit.click();
    return this;
  }

  async createWord(word: string, mod: string): Promise<this> {
    await this.fillWord(word, mod);
    await this.submitWord();
    return this;
  }

  async startEditWord(id: number): Promise<this> {
    await this.wordEditButton(id).click();
    return this;
  }

  async deleteWord(id: number): Promise<this> {
    await this.wordDeleteButton(id).click();
    return this;
  }

  async wordIdByText(word: string): Promise<number | null> {
    return this.page.evaluate((target) => {
      const rows = Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="admin-word-row-"]'));
      const row = rows.find((element) => element.innerText.includes(target));
      if (!row) {
        return null;
      }
      const id = row.getAttribute("data-testid")?.split("-").pop();
      return id ? Number(id) : null;
    }, word);
  }

  async wordRowText(id: number): Promise<string> {
    return (await this.wordRow(id).innerText()).replace(/\s+/g, " ").trim();
  }

  async wordErrorText(): Promise<string> {
    return (await this.wordError.innerText()).replace(/\s+/g, " ").trim();
  }

  async wordSuccessText(): Promise<string> {
    return (await this.wordSuccess.innerText()).replace(/\s+/g, " ").trim();
  }

  async wordFieldError(field: "word" | "mod"): Promise<string> {
    const id = field === "word" ? "#admin-word-word-error" : "#admin-word-mod-error";
    return (await this.page.locator(id).innerText()).trim();
  }

  async isWordFieldErrorVisible(field: "word" | "mod"): Promise<boolean> {
    const id = field === "word" ? "#admin-word-word-error" : "#admin-word-mod-error";
    return this.page.locator(id).isVisible();
  }

  // ---------- Веса модели ----------

  get settingsNameInput(): Locator {
    return this.byTestId("admin-settings-name");
  }

  get settingsBodyInput(): Locator {
    return this.byTestId("admin-settings-weight-body");
  }

  get settingsEquipInput(): Locator {
    return this.byTestId("admin-settings-weight-equip");
  }

  get settingsLevelInput(): Locator {
    return this.byTestId("admin-settings-weight-level");
  }

  get settingsActiveCheckbox(): Locator {
    return this.byTestId("admin-settings-is-active");
  }

  get settingsSubmit(): Locator {
    return this.byTestId("admin-settings-submit");
  }

  get settingsCancel(): Locator {
    return this.byTestId("admin-settings-cancel");
  }

  get settingsError(): Locator {
    return this.byTestId("admin-settings-error");
  }

  get settingsSuccess(): Locator {
    return this.byTestId("admin-settings-success");
  }

  get settingsActionError(): Locator {
    return this.byTestId("admin-settings-action-error");
  }

  get settingsActionSuccess(): Locator {
    return this.byTestId("admin-settings-action-success");
  }

  get settingsActiveCount(): Locator {
    return this.byTestId("admin-settings-active-count");
  }

  get settingsInvariant(): Locator {
    return this.byTestId("admin-settings-invariant");
  }

  settingsRow(id: number): Locator {
    return this.byTestId(`admin-settings-row-${id}`);
  }

  settingsRows(): Locator {
    return this.page.locator('[data-testid^="admin-settings-row-"]');
  }

  activeBadges(): Locator {
    return this.page.locator('[data-testid^="admin-settings-active-badge-"]');
  }

  settingsEditButton(id: number): Locator {
    return this.byTestId(`admin-settings-edit-${id}`);
  }

  settingsToggleButton(id: number): Locator {
    return this.byTestId(`admin-settings-toggle-${id}`);
  }

  settingsDeleteButton(id: number): Locator {
    return this.byTestId(`admin-settings-delete-${id}`);
  }

  async fillSettings(values: SettingsFormValues): Promise<this> {
    await this.settingsNameInput.fill(values.name);
    if (values.weight_body !== undefined) {
      await this.settingsBodyInput.fill(values.weight_body);
    }
    if (values.weight_equip !== undefined) {
      await this.settingsEquipInput.fill(values.weight_equip);
    }
    if (values.weight_level !== undefined) {
      await this.settingsLevelInput.fill(values.weight_level);
    }
    if (values.is_active !== undefined) {
      await this.settingsActiveCheckbox.setChecked(values.is_active);
    }
    return this;
  }

  async submitSettings(): Promise<this> {
    await this.settingsSubmit.click();
    return this;
  }

  async createSetting(values: SettingsFormValues): Promise<this> {
    await this.fillSettings(values);
    await this.submitSettings();
    return this;
  }

  async editSetting(id: number): Promise<this> {
    await this.settingsEditButton(id).click();
    return this;
  }

  async toggleSetting(id: number): Promise<this> {
    await this.settingsToggleButton(id).click();
    return this;
  }

  async deleteSetting(id: number): Promise<this> {
    await this.settingsDeleteButton(id).click();
    return this;
  }

  async settingsIdByName(name: string): Promise<number | null> {
    return this.page.evaluate((target) => {
      const rows = Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="admin-settings-row-"]'));
      const row = rows.find((element) => element.innerText.includes(target));
      if (!row) {
        return null;
      }
      const id = row.getAttribute("data-testid")?.split("-").pop();
      return id ? Number(id) : null;
    }, name);
  }

  async activeBadgeIds(): Promise<number[]> {
    const ids = await this.activeBadges().evaluateAll((elements) =>
      elements.map((element) => element.getAttribute("data-testid") ?? ""),
    );
    return ids.map((testId) => Number(testId.split("-").pop())).filter((value) => Number.isFinite(value));
  }

  async settingsRowText(id: number): Promise<string> {
    return (await this.settingsRow(id).innerText()).replace(/\s+/g, " ").trim();
  }

  async settingsActiveCountValue(): Promise<string> {
    return (await this.settingsActiveCount.innerText()).trim();
  }

  async settingsErrorText(): Promise<string> {
    return (await this.settingsError.innerText()).replace(/\s+/g, " ").trim();
  }

  async settingsSuccessText(): Promise<string> {
    return (await this.settingsSuccess.innerText()).replace(/\s+/g, " ").trim();
  }

  async settingsActionErrorText(): Promise<string> {
    return (await this.settingsActionError.innerText()).replace(/\s+/g, " ").trim();
  }

  async settingsActionSuccessText(): Promise<string> {
    return (await this.settingsActionSuccess.innerText()).replace(/\s+/g, " ").trim();
  }

  async weightFieldError(field: WeightField): Promise<string> {
    const selector =
      field === "weight_body"
        ? "#admin-settings-weight-body-error"
        : field === "weight_equip"
          ? "#admin-settings-weight-equip-error"
          : "#admin-settings-weight-level-error";
    return (await this.page.locator(selector).innerText()).trim();
  }

  async isWeightFieldErrorVisible(field: WeightField): Promise<boolean> {
    const selector =
      field === "weight_body"
        ? "#admin-settings-weight-body-error"
        : field === "weight_equip"
          ? "#admin-settings-weight-equip-error"
          : "#admin-settings-weight-level-error";
    return this.page.locator(selector).isVisible();
  }

  // ---------- Пользователи ----------

  userRows(): Locator {
    return this.page.locator('[data-testid^="admin-user-row-"]');
  }

  userRow(id: number): Locator {
    return this.byTestId(`admin-user-row-${id}`);
  }

  userRoleSelect(id: number): Locator {
    return this.byTestId(`admin-user-role-${id}`);
  }

  userSaveButton(id: number): Locator {
    return this.byTestId(`admin-user-save-${id}`);
  }

  userCurrentRole(id: number): Locator {
    return this.byTestId(`admin-user-current-role-${id}`);
  }

  get usersError(): Locator {
    return this.byTestId("admin-users-error");
  }

  get usersSuccess(): Locator {
    return this.byTestId("admin-users-success");
  }

  get usersNextButton(): Locator {
    return this.byTestId("admin-users-next");
  }

  get usersPrevButton(): Locator {
    return this.byTestId("admin-users-prev");
  }

  get usersPageLabel(): Locator {
    return this.byTestId("admin-users-page");
  }

  get usersRetryButton(): Locator {
    return this.byTestId("admin-users-retry");
  }

  async userIdByEmail(email: string): Promise<number | null> {
    return this.page.evaluate((target) => {
      const rows = Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="admin-user-row-"]'));
      const row = rows.find((element) => element.innerText.includes(target));
      if (!row) {
        return null;
      }
      const id = row.getAttribute("data-testid")?.split("-").pop();
      return id ? Number(id) : null;
    }, email);
  }

  async selectUserRole(userId: number, role: "user" | "admin"): Promise<this> {
    await this.userRoleSelect(userId).selectOption(role);
    return this;
  }

  async saveUserRole(userId: number): Promise<this> {
    await this.userSaveButton(userId).click();
    return this;
  }

  async changeUserRole(userId: number, role: "user" | "admin"): Promise<this> {
    await this.selectUserRole(userId, role);
    await this.saveUserRole(userId);
    return this;
  }

  async userRoleText(userId: number): Promise<string> {
    return (await this.userCurrentRole(userId).innerText()).trim();
  }

  async isUserSaveDisabled(userId: number): Promise<boolean> {
    return this.userSaveButton(userId).isDisabled();
  }

  async usersErrorText(): Promise<string> {
    return (await this.usersError.innerText()).replace(/\s+/g, " ").trim();
  }

  async usersSuccessText(): Promise<string> {
    return (await this.usersSuccess.innerText()).replace(/\s+/g, " ").trim();
  }

  async usersNextPage(): Promise<this> {
    await this.usersNextButton.click();
    return this;
  }

  async usersPrevPage(): Promise<this> {
    await this.usersPrevButton.click();
    return this;
  }

  async usersPageText(): Promise<string> {
    return (await this.usersPageLabel.innerText()).trim();
  }

  // ---------- Упражнения ----------

  exerciseRows(): Locator {
    return this.page.locator('[data-testid^="admin-exercise-row-"]');
  }

  exerciseRow(id: number): Locator {
    return this.byTestId(`admin-exercise-row-${id}`);
  }

  exerciseOpenButton(id: number): Locator {
    return this.byTestId(`admin-exercise-open-${id}`);
  }

  get exerciseDetail(): Locator {
    return this.byTestId("admin-exercise-detail");
  }

  get exerciseDetailTitle(): Locator {
    return this.byTestId("admin-exercise-detail-title");
  }

  get exerciseDetailClose(): Locator {
    return this.byTestId("admin-exercise-detail-close");
  }

  get exerciseDetailFeatures(): Locator {
    return this.byTestId("admin-exercise-detail-features");
  }

  get exercisesNextButton(): Locator {
    return this.byTestId("admin-exercises-next");
  }

  get exercisesPrevButton(): Locator {
    return this.byTestId("admin-exercises-prev");
  }

  get exercisesPageLabel(): Locator {
    return this.byTestId("admin-exercises-page");
  }

  async openExercise(id: number): Promise<this> {
    await this.exerciseOpenButton(id).click();
    return this;
  }

  async openExerciseByTitle(title: string): Promise<number> {
    const rowId = await this.page.evaluate((target) => {
      const rows = Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="admin-exercise-row-"]'));
      const row = rows.find((element) => element.innerText.includes(target));
      if (!row) {
        return null;
      }
      const id = row.getAttribute("data-testid")?.split("-").pop();
      return id ? Number(id) : null;
    }, title);
    if (rowId === null) {
      throw new Error(`Упражнение «${title}» не найдено на текущей странице`);
    }
    await this.openExercise(rowId);
    return rowId;
  }

  async closeExercise(): Promise<this> {
    await this.exerciseDetailClose.click();
    return this;
  }

  async exerciseDetailTitleText(): Promise<string> {
    return (await this.exerciseDetailTitle.innerText()).trim();
  }

  async exerciseDetailFeaturesText(): Promise<string> {
    return (await this.exerciseDetailFeatures.innerText()).replace(/\s+/g, " ").trim();
  }

  async exerciseRowText(id: number): Promise<string> {
    return (await this.exerciseRow(id).innerText()).replace(/\s+/g, " ").trim();
  }

  async exercisesNextPage(): Promise<this> {
    await this.exercisesNextButton.click();
    return this;
  }

  async exercisesPrevPage(): Promise<this> {
    await this.exercisesPrevButton.click();
    return this;
  }

  async exercisesPageText(): Promise<string> {
    return (await this.exercisesPageLabel.innerText()).trim();
  }

  // ---------- Аудит ----------

  get auditActionInput(): Locator {
    return this.byTestId("admin-audit-filter-action");
  }

  get auditUserInput(): Locator {
    return this.byTestId("admin-audit-filter-user");
  }

  get auditStatusSelect(): Locator {
    return this.byTestId("admin-audit-filter-status");
  }

  get auditSubmit(): Locator {
    return this.byTestId("admin-audit-filter-submit");
  }

  get auditReset(): Locator {
    return this.byTestId("admin-audit-filter-reset");
  }

  get auditFilterError(): Locator {
    return this.byTestId("admin-audit-filter-error");
  }

  auditRows(): Locator {
    return this.page.locator('[data-testid^="admin-audit-row-"]');
  }

  get auditEmpty(): Locator {
    return this.byTestId("admin-audit-empty");
  }

  get auditLoadError(): Locator {
    return this.byTestId("admin-audit-load-error");
  }

  get auditRetry(): Locator {
    return this.byTestId("admin-audit-retry");
  }

  get auditNextButton(): Locator {
    return this.byTestId("admin-audit-next");
  }

  get auditPrevButton(): Locator {
    return this.byTestId("admin-audit-prev");
  }

  get auditPageLabel(): Locator {
    return this.byTestId("admin-audit-page");
  }

  async applyAuditFilters(filters: AuditFilters): Promise<this> {
    if (filters.action !== undefined) {
      await this.auditActionInput.fill(filters.action);
    }
    if (filters.user_id !== undefined) {
      await this.auditUserInput.fill(filters.user_id);
    }
    if (filters.status !== undefined) {
      await this.auditStatusSelect.selectOption(filters.status);
    }
    await this.auditSubmit.click();
    return this;
  }

  async resetAuditFilters(): Promise<this> {
    await this.auditReset.click();
    return this;
  }

  async auditRowTexts(): Promise<string[]> {
    const texts = await this.auditRows().allInnerTexts();
    return texts.map((text) => text.replace(/\s+/g, " ").trim());
  }

  async auditFilterErrorText(): Promise<string> {
    return (await this.auditFilterError.innerText()).trim();
  }

  async auditPageText(): Promise<string> {
    return (await this.auditPageLabel.innerText()).trim();
  }
}
