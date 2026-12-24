"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AlertTriangle, CheckCircle2, KeyRound, LogIn, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/Logo";
import { api } from "@/lib/api/client";
import { resetErrorMessage } from "@/lib/auth/errors";
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  RESET_TOKEN_MIN_LENGTH,
  hasErrors,
  validatePasswordResetConfirm,
  type FieldErrors,
  type PasswordResetConfirmValues,
} from "@/lib/validation";

interface ResetPasswordFormProps {
  initialToken?: string;
}

export function ResetPasswordForm({ initialToken = "" }: ResetPasswordFormProps) {
  const [values, setValues] = useState<PasswordResetConfirmValues>({
    token: initialToken,
    new_password: "",
    confirm_password: "",
  });
  const [errors, setErrors] = useState<FieldErrors<PasswordResetConfirmValues>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successDetail, setSuccessDetail] = useState<string | null>(null);

  const updateField = (field: keyof PasswordResetConfirmValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validatePasswordResetConfirm(values);
    setErrors(validation);
    if (hasErrors(validation)) {
      return;
    }
    setSubmitting(true);
    setServerError(null);
    try {
      const result = await api.confirmPasswordReset(values.token.trim(), values.new_password);
      setSuccessDetail(result.detail || "Пароль обновлён");
      setValues((prev) => ({ ...prev, token: "", new_password: "", confirm_password: "" }));
    } catch (error: unknown) {
      setServerError(resetErrorMessage(error, "confirm"));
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

        <h1 className="auth-card__title">Новый пароль</h1>
        <p className="auth-card__subtitle">
          Введите одноразовый токен сброса и новый пароль от {PASSWORD_MIN_LENGTH} до{" "}
          {PASSWORD_MAX_LENGTH} символов. Токен действует 30 минут и сгорает после использования.
        </p>

        {successDetail ? (
          <div className="form" data-testid="reset-success-block">
            <div className="alert alert--success" role="status" data-testid="reset-success">
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>{successDetail}</span>
            </div>
            <p className="field-hint">
              Войдите с новым паролем. Если вы не запрашивали сброс, обратитесь к администратору.
            </p>
            <Link prefetch={false} href="/login" className="btn btn-primary btn-block btn-lg" data-testid="reset-login-link">
              <LogIn size={18} aria-hidden="true" />
              <span>Войти с новым паролем</span>
            </Link>
          </div>
        ) : (
          <form className="form" onSubmit={handleSubmit} noValidate data-testid="reset-form">
            {serverError ? (
              <div className="alert alert--error" role="alert" data-testid="reset-error">
                <AlertTriangle size={18} aria-hidden="true" />
                <span>{serverError}</span>
              </div>
            ) : null}

            <div className="alert alert--warning" role="note" data-testid="reset-token-note">
              <ShieldCheck size={18} aria-hidden="true" />
              <span>
                API не возвращает токен в ответе. В локальном/dev-запуске backend токен сброса
                пишется в лог сервера; в production запись в лог отключена, а доставка писем в
                учебном проекте не настроена — токен выдаёт администратор.
              </span>
            </div>

            <div className="field">
              <label className="field__label" htmlFor="reset-token">
                Токен сброса
              </label>
              <input
                id="reset-token"
                name="token"
                type="text"
                className={`input${errors.token ? " input--invalid" : ""}`}
                autoComplete="off"
                spellCheck={false}
                placeholder="Вставьте токен из лога сервера"
                value={values.token}
                onChange={(event) => updateField("token", event.target.value)}
                aria-invalid={errors.token ? "true" : undefined}
                aria-describedby={errors.token ? "reset-token-error" : "reset-token-hint"}
                data-testid="reset-token"
              />
              <p className="field-hint" id="reset-token-hint">
                Не короче {RESET_TOKEN_MIN_LENGTH} символов.
              </p>
              {errors.token ? (
                <p className="field-error" id="reset-token-error" role="alert">
                  {errors.token}
                </p>
              ) : null}
            </div>

            <div className="field">
              <label className="field__label" htmlFor="reset-new-password">
                Новый пароль
              </label>
              <input
                id="reset-new-password"
                name="new_password"
                type="password"
                className={`input${errors.new_password ? " input--invalid" : ""}`}
                autoComplete="new-password"
                placeholder={`От ${PASSWORD_MIN_LENGTH} до ${PASSWORD_MAX_LENGTH} символов`}
                value={values.new_password}
                onChange={(event) => updateField("new_password", event.target.value)}
                aria-invalid={errors.new_password ? "true" : undefined}
                aria-describedby={errors.new_password ? "reset-new-password-error" : undefined}
                data-testid="reset-new-password"
              />
              {errors.new_password ? (
                <p className="field-error" id="reset-new-password-error" role="alert">
                  {errors.new_password}
                </p>
              ) : null}
            </div>

            <div className="field">
              <label className="field__label" htmlFor="reset-confirm-password">
                Повторите новый пароль
              </label>
              <input
                id="reset-confirm-password"
                name="confirm_password"
                type="password"
                className={`input${errors.confirm_password ? " input--invalid" : ""}`}
                autoComplete="new-password"
                placeholder="Ещё раз"
                value={values.confirm_password}
                onChange={(event) => updateField("confirm_password", event.target.value)}
                aria-invalid={errors.confirm_password ? "true" : undefined}
                aria-describedby={
                  errors.confirm_password ? "reset-confirm-password-error" : undefined
                }
                data-testid="reset-confirm-password"
              />
              {errors.confirm_password ? (
                <p className="field-error" id="reset-confirm-password-error" role="alert">
                  {errors.confirm_password}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={submitting}
              data-testid="reset-submit"
            >
              {submitting ? (
                <>
                  <span className="spinner spinner--sm" aria-hidden="true" />
                  <span>Сохраняем пароль…</span>
                </>
              ) : (
                <>
                  <KeyRound size={18} aria-hidden="true" />
                  <span>Сохранить новый пароль</span>
                </>
              )}
            </button>
          </form>
        )}

        <p className="auth-card__footer">
          Нужен новый токен?{" "}
          <Link prefetch={false} href="/forgot-password" className="text-link" data-testid="reset-forgot-link">
            Запросить сброс
          </Link>
        </p>
        <p className="auth-card__footer auth-card__footer--secondary">
          <Link prefetch={false} href="/login" className="text-link" data-testid="reset-login-back-link">
            Вернуться ко входу
          </Link>
        </p>
      </div>
    </div>
  );
}
