import { Locator, Page } from "@playwright/test";
import { BasePage } from "./base.page";

export class LoginPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  get form(): Locator {
    return this.byTestId("login-form");
  }

  get emailInput(): Locator {
    return this.byTestId("login-email");
  }

  get passwordInput(): Locator {
    return this.byTestId("login-password");
  }

  get submitButton(): Locator {
    return this.byTestId("login-submit");
  }

  get errorAlert(): Locator {
    return this.byTestId("login-error");
  }

  get forgotLink(): Locator {
    return this.byTestId("login-forgot-link");
  }

  get registerLink(): Locator {
    return this.byTestId("login-register-link");
  }

  async open(path = "/login"): Promise<void> {
    await this.goto(path);
  }

  async fill(email: string, password: string): Promise<void> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
  }

  async submit(): Promise<void> {
    await this.submitButton.click();
  }

  async login(email: string, password: string): Promise<void> {
    await this.fill(email, password);
    await this.submit();
  }

  async goToForgotPassword(): Promise<void> {
    await this.forgotLink.click();
  }

  async goToRegister(): Promise<void> {
    await this.registerLink.click();
  }

  async fieldError(field: "email" | "password"): Promise<string> {
    return (await this.page.locator(`#login-${field}-error`).innerText()).trim();
  }

  async fieldErrorVisible(field: "email" | "password"): Promise<boolean> {
    return this.page.locator(`#login-${field}-error`).isVisible();
  }

  async errorText(): Promise<string> {
    return (await this.errorAlert.innerText()).trim();
  }

  async isSubmitDisabled(): Promise<boolean> {
    return this.submitButton.isDisabled();
  }

  async emailAriaInvalid(): Promise<string | null> {
    return this.emailInput.getAttribute("aria-invalid");
  }
}
