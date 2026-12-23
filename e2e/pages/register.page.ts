import { Locator, Page } from "@playwright/test";
import { BasePage } from "./base.page";

export type RegisterField = "name" | "email" | "password";

export class RegisterPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  get form(): Locator {
    return this.byTestId("register-form");
  }

  get nameInput(): Locator {
    return this.byTestId("register-name");
  }

  get emailInput(): Locator {
    return this.byTestId("register-email");
  }

  get passwordInput(): Locator {
    return this.byTestId("register-password");
  }

  get submitButton(): Locator {
    return this.byTestId("register-submit");
  }

  get errorAlert(): Locator {
    return this.byTestId("register-error");
  }

  get loginLink(): Locator {
    return this.byTestId("register-login-link");
  }

  async open(): Promise<void> {
    await this.goto("/register");
  }

  async fill(name: string, email: string, password: string): Promise<void> {
    await this.nameInput.fill(name);
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
  }

  async submit(): Promise<void> {
    await this.submitButton.click();
  }

  async register(name: string, email: string, password: string): Promise<void> {
    await this.fill(name, email, password);
    await this.submit();
  }

  async fieldError(field: RegisterField): Promise<string> {
    return (await this.page.locator(`#register-${field}-error`).innerText()).trim();
  }

  async fieldErrorVisible(field: RegisterField): Promise<boolean> {
    return this.page.locator(`#register-${field}-error`).isVisible();
  }

  async errorText(): Promise<string> {
    return (await this.errorAlert.innerText()).trim();
  }

  async isSubmitDisabled(): Promise<boolean> {
    return this.submitButton.isDisabled();
  }
}
