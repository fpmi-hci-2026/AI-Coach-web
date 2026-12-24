"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AlertTriangle, CheckCircle2, KeyRound, Send } from "lucide-react";
import { BrandMark } from "@/components/Logo";
import { api } from "@/lib/api/client";
import { resetErrorMessage } from "@/lib/auth/errors";
import {
  hasErrors,
  validatePasswordResetRequest,
  type FieldErrors,
  type PasswordResetRequestValues,
} from "@/lib/validation";

export function ForgotPasswordForm() {
  const [values, setValues] = useState<PasswordResetRequestValues>({ email: "" });
  const [errors, setErrors] = useState<FieldErrors<PasswordResetRequestValues>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successDetail, setSuccessDetail] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validatePasswordResetRequest(values);
    setErrors(validation);
    if (hasErrors(validation)) {
      return;
    }
    setSubmitting(true);
    setServerError(null);
    setSuccessDetail(null);
    try {
      const result = await api.requestPasswordReset(values.email.trim());
      setSuccessDetail(result.detail || "Если аккаунт существует, письмо отправлено");
    } catch (error: unknown) {
      setServerError(resetErrorMessage(error, "request"));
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

        <h1 className="auth-card__title">Восстановление доступа</h1>
        <p className="auth-card__subtitle">
          Укажите e-mail аккаунта. Сервер ответит одинаково для существующего и несуществующего
          адреса, чтобы не раскрывать наличие аккаунта.
        </p>

        <form className="form" onSubmit={handleSubmit} noValidate data-testid="forgot-form">
          {serverError ? (
            <div className="alert alert--error" role="alert" data-testid="forgot-error">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          ) : null}

          {successDetail ? (
            <div className="alert alert--success" role="status" data-testid="forgot-success">
              <CheckCircle2 size={18} aria-hidden="true" />
              <div className="alert__body">
                <span>{successDetail}</span>
                <span>
                  API не возвращает токен в ответе. В локальном/dev-запуске backend токен сброса
                  пишется в лог сервера (в production запись в лог отключена); доставка писем в
                  учебном проекте не настроена.
                </span>
              </div>
            </div>
          ) : null}

          <div className="field">
            <label className="field__label" htmlFor="forgot-email">
              E-mail
            </label>
            <input
              id="forgot-email"
              name="email"
              type="email"
              className={`input${errors.email ? " input--invalid" : ""}`}
              autoComplete="email"
              inputMode="email"
              placeholder="name@example.com"
              value={values.email}
              onChange={(event) => {
                setValues({ email: event.target.value });
                setErrors((prev) => ({ ...prev, email: undefined }));
              }}
              aria-invalid={errors.email ? "true" : undefined}
              aria-describedby={errors.email ? "forgot-email-error" : undefined}
              data-testid="forgot-email"
            />
            {errors.email ? (
              <p className="field-error" id="forgot-email-error" role="alert">
                {errors.email}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={submitting}
            data-testid="forgot-submit"
          >
            {submitting ? (
              <>
                <span className="spinner spinner--sm" aria-hidden="true" />
                <span>Отправляем запрос…</span>
              </>
            ) : (
              <>
                <Send size={18} aria-hidden="true" />
                <span>Запросить сброс пароля</span>
              </>
            )}
          </button>
        </form>

        {successDetail ? (
          <p className="auth-card__footer">
            <Link prefetch={false} href="/reset-password" className="btn btn-secondary btn-block" data-testid="forgot-confirm-link">
              <KeyRound size={18} aria-hidden="true" />
              <span>Ввести токен и новый пароль</span>
            </Link>
          </p>
        ) : null}

        <p className="auth-card__footer">
          Вспомнили пароль?{" "}
          <Link prefetch={false} href="/login" className="text-link" data-testid="forgot-login-link">
            Войти
          </Link>
        </p>
        <p className="auth-card__footer auth-card__footer--secondary">
          Нет аккаунта?{" "}
          <Link prefetch={false} href="/register" className="text-link" data-testid="forgot-register-link">
            Зарегистрироваться
          </Link>
        </p>
      </div>
    </div>
  );
}
