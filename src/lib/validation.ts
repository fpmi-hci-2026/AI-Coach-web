export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const NAME_MAX_LENGTH = 100;
export const EMAIL_MAX_LENGTH = 255;

export interface LoginValues {
  email: string;
  password: string;
}

export interface RegisterValues extends LoginValues {
  name: string;
}

export interface PasswordResetRequestValues {
  email: string;
}

export interface PasswordResetConfirmValues {
  token: string;
  new_password: string;
  confirm_password: string;
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export const RESET_TOKEN_MIN_LENGTH = 16;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  const email = value.trim();
  return email.length > 0 && email.length <= EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(email);
}

export function validateLogin(values: LoginValues): FieldErrors<LoginValues> {
  const errors: FieldErrors<LoginValues> = {};
  if (!values.email.trim()) {
    errors.email = "Введите e-mail";
  } else if (!isValidEmail(values.email)) {
    errors.email = "Введите корректный e-mail";
  }
  if (!values.password) {
    errors.password = "Введите пароль";
  }
  return errors;
}

export function validateRegister(values: RegisterValues): FieldErrors<RegisterValues> {
  const errors: FieldErrors<RegisterValues> = {};
  const name = values.name.trim();
  if (!name) {
    errors.name = "Введите имя";
  } else if (name.length > NAME_MAX_LENGTH) {
    errors.name = `Имя не должно превышать ${NAME_MAX_LENGTH} символов`;
  }

  if (!values.email.trim()) {
    errors.email = "Введите e-mail";
  } else if (!isValidEmail(values.email)) {
    errors.email = "Введите корректный e-mail";
  }

  if (!values.password) {
    errors.password = "Введите пароль";
  } else if (values.password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `Пароль должен содержать не менее ${PASSWORD_MIN_LENGTH} символов`;
  } else if (values.password.length > PASSWORD_MAX_LENGTH) {
    errors.password = `Пароль не должен превышать ${PASSWORD_MAX_LENGTH} символов`;
  }

  return errors;
}

export function hasErrors<T>(errors: FieldErrors<T>): boolean {
  return Object.values(errors).some(Boolean);
}

export function validatePasswordResetRequest(
  values: PasswordResetRequestValues,
): FieldErrors<PasswordResetRequestValues> {
  const errors: FieldErrors<PasswordResetRequestValues> = {};
  if (!values.email.trim()) {
    errors.email = "Введите e-mail";
  } else if (!isValidEmail(values.email)) {
    errors.email = "Введите корректный e-mail";
  }
  return errors;
}

export function validatePasswordResetConfirm(
  values: PasswordResetConfirmValues,
): FieldErrors<PasswordResetConfirmValues> {
  const errors: FieldErrors<PasswordResetConfirmValues> = {};
  const token = values.token.trim();
  if (!token) {
    errors.token = "Введите токен из письма или лога сервера";
  } else if (token.length < RESET_TOKEN_MIN_LENGTH) {
    errors.token = `Токен должен быть не короче ${RESET_TOKEN_MIN_LENGTH} символов`;
  }

  if (!values.new_password) {
    errors.new_password = "Введите новый пароль";
  } else if (values.new_password.length < PASSWORD_MIN_LENGTH) {
    errors.new_password = `Пароль должен содержать не менее ${PASSWORD_MIN_LENGTH} символов`;
  } else if (values.new_password.length > PASSWORD_MAX_LENGTH) {
    errors.new_password = `Пароль не должен превышать ${PASSWORD_MAX_LENGTH} символов`;
  }

  if (!values.confirm_password) {
    errors.confirm_password = "Повторите новый пароль";
  } else if (values.confirm_password !== values.new_password) {
    errors.confirm_password = "Пароли не совпадают";
  }

  return errors;
}
