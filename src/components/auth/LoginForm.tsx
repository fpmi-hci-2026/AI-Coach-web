"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { LogIn } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BrandMark } from "@/components/Logo";
import { authErrorMessage } from "@/lib/auth/errors";
import {
  hasErrors,
  validateLogin,
  type FieldErrors,
  type LoginValues,
} from "@/lib/validation";

export function LoginForm() {
  const { user, ready, login } = useAuth();
  const router = useRouter();

  const [values, setValues] = useState<LoginValues>({ email: "", password: "" });
  const [errors, setErrors] = useState<FieldErrors<LoginValues>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (ready && user) {
      const rawNext = new URLSearchParams(window.location.search).get("next");
      const nextPath =
        rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/catalog";
      router.replace(nextPath);
    }
  }, [ready, user, router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateLogin(values);
    setErrors(validation);
    if (hasErrors(validation)) {
      return;
    }
    setSubmitting(true);
    setServerError(null);
    try {
      await login(values.email, values.password);
    } catch (error) {
      setServerError(authErrorMessage(error, "login"));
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

        <h1 className="auth-card__title">Вход в личный кабинет</h1>
        <p className="auth-card__subtitle">
          Войдите, чтобы открыть каталог упражнений и сохранять свои тренировки.
        </p>

        <form className="form" onSubmit={handleSubmit} noValidate data-testid="login-form">
          {serverError ? (
            <div className="alert alert--error" role="alert" data-testid="login-error">
              {serverError}
            </div>
          ) : null}

          <div className="field">
            <label className="field__label" htmlFor="login-email">
              E-mail
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              className={`input${errors.email ? " input--invalid" : ""}`}
              autoComplete="email"
              inputMode="email"
              placeholder="name@example.com"
              value={values.email}
              onChange={(event) => setValues((prev) => ({ ...prev, email: event.target.value }))}
              aria-invalid={errors.email ? "true" : undefined}
              aria-describedby={errors.email ? "login-email-error" : undefined}
              data-testid="login-email"
            />
            {errors.email ? (
              <p className="field-error" id="login-email-error" role="alert">
                {errors.email}
              </p>
            ) : null}
          </div>

          <div className="field">
            <label className="field__label" htmlFor="login-password">
              Пароль
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              className={`input${errors.password ? " input--invalid" : ""}`}
              autoComplete="current-password"
              placeholder="Минимум 8 символов"
              value={values.password}
              onChange={(event) => setValues((prev) => ({ ...prev, password: event.target.value }))}
              aria-invalid={errors.password ? "true" : undefined}
              aria-describedby={errors.password ? "login-password-error" : undefined}
              data-testid="login-password"
            />
            {errors.password ? (
              <p className="field-error" id="login-password-error" role="alert">
                {errors.password}
              </p>
            ) : null}
          </div>

          <p className="auth-card__helper">
            <Link prefetch={false} href="/forgot-password" className="text-link" data-testid="login-forgot-link">
              Забыли пароль?
            </Link>
          </p>

          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={submitting}
            data-testid="login-submit"
          >
            <LogIn size={18} aria-hidden="true" />
            <span>{submitting ? "Вход…" : "Войти"}</span>
          </button>
        </form>

        <p className="auth-card__footer">
          Нет учётной записи?{" "}
          <Link prefetch={false} href="/register" className="text-link" data-testid="login-register-link">
            Зарегистрироваться
          </Link>
        </p>
      </div>
    </div>
  );
}
