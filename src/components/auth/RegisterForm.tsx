"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BrandMark } from "@/components/Logo";
import { authErrorMessage } from "@/lib/auth/errors";
import {
  PASSWORD_MIN_LENGTH,
  hasErrors,
  validateRegister,
  type FieldErrors,
  type RegisterValues,
} from "@/lib/validation";

export function RegisterForm() {
  const { user, ready, register } = useAuth();
  const router = useRouter();

  const [values, setValues] = useState<RegisterValues>({
    name: "",
    email: "",
    password: "",
  });
  const [errors, setErrors] = useState<FieldErrors<RegisterValues>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (ready && user) {
      router.replace("/catalog");
    }
  }, [ready, user, router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateRegister(values);
    setErrors(validation);
    if (hasErrors(validation)) {
      return;
    }
    setSubmitting(true);
    setServerError(null);
    try {
      await register(values.name, values.email, values.password);
    } catch (error) {
      setServerError(authErrorMessage(error, "register"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Link prefetch={false} href="/" className="brand brand--centered" aria-label="AI Coach — на главную">
          <span className="brand__icon" aria-hidden="true">
            <BrandMark size={34} />
          </span>
          <span className="brand__text">AI Coach</span>
        </Link>

        <h1 className="auth-card__title">Регистрация</h1>
        <p className="auth-card__subtitle">
          Создайте аккаунт, чтобы получать персональные и безопасные планы тренировок.
        </p>

        <form className="form" onSubmit={handleSubmit} noValidate data-testid="register-form">
          {serverError ? (
            <div className="alert alert--error" role="alert" data-testid="register-error">
              {serverError}
            </div>
          ) : null}

          <div className="field">
            <label className="field__label" htmlFor="register-name">
              Имя
            </label>
            <input
              id="register-name"
              name="name"
              type="text"
              className={`input${errors.name ? " input--invalid" : ""}`}
              autoComplete="name"
              placeholder="Например, Анна"
              value={values.name}
              onChange={(event) => setValues((prev) => ({ ...prev, name: event.target.value }))}
              aria-invalid={errors.name ? "true" : undefined}
              aria-describedby={errors.name ? "register-name-error" : undefined}
              data-testid="register-name"
            />
            {errors.name ? (
              <p className="field-error" id="register-name-error" role="alert">
                {errors.name}
              </p>
            ) : null}
          </div>

          <div className="field">
            <label className="field__label" htmlFor="register-email">
              E-mail
            </label>
            <input
              id="register-email"
              name="email"
              type="email"
              className={`input${errors.email ? " input--invalid" : ""}`}
              autoComplete="email"
              inputMode="email"
              placeholder="name@example.com"
              value={values.email}
              onChange={(event) => setValues((prev) => ({ ...prev, email: event.target.value }))}
              aria-invalid={errors.email ? "true" : undefined}
              aria-describedby={errors.email ? "register-email-error" : undefined}
              data-testid="register-email"
            />
            {errors.email ? (
              <p className="field-error" id="register-email-error" role="alert">
                {errors.email}
              </p>
            ) : null}
          </div>

          <div className="field">
            <label className="field__label" htmlFor="register-password">
              Пароль
            </label>
            <input
              id="register-password"
              name="password"
              type="password"
              className={`input${errors.password ? " input--invalid" : ""}`}
              autoComplete="new-password"
              placeholder={`Не менее ${PASSWORD_MIN_LENGTH} символов`}
              value={values.password}
              onChange={(event) => setValues((prev) => ({ ...prev, password: event.target.value }))}
              aria-invalid={errors.password ? "true" : undefined}
              aria-describedby={
                errors.password ? "register-password-error register-password-hint" : "register-password-hint"
              }
              data-testid="register-password"
            />
            <p className="field-hint" id="register-password-hint">
              Минимальная длина пароля — {PASSWORD_MIN_LENGTH} символов.
            </p>
            {errors.password ? (
              <p className="field-error" id="register-password-error" role="alert">
                {errors.password}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={submitting}
            data-testid="register-submit"
          >
            <UserPlus size={18} aria-hidden="true" />
            <span>{submitting ? "Создаём аккаунт…" : "Зарегистрироваться"}</span>
          </button>
        </form>

        <p className="auth-card__footer">
          Уже есть аккаунт?{" "}
          <Link prefetch={false} href="/login" className="text-link" data-testid="register-login-link">
            Войти
          </Link>
        </p>
      </div>
    </div>
  );
}
