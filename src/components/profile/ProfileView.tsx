"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Mail,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ApiError, api } from "@/lib/api/client";
import type { FormDataResponse, User, UserLevel } from "@/lib/api/types";
import {
  EQUIPMENT_LABELS,
  LEVEL_LABELS,
  labelFor,
} from "@/lib/labels";
import {
  PROFILE_LEVELS,
  buildProfileUpdate,
  hasProfileChanges,
  hasProfileErrors,
  profileToDraft,
  validateProfileDraft,
  type ProfileDraft,
  type ProfileErrors,
} from "@/lib/profile";
import { toggleInList } from "@/lib/selection";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, "-")
    .replace(/^-+|-+$/g, "");
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

const EMPTY_DRAFT: ProfileDraft = { level: "", equipment: [], injuries: [] };

export function ProfileView() {
  const { user, token, logout, updateUser } = useAuth();

  const [profile, setProfile] = useState<User | null>(null);
  const [initialDraft, setInitialDraft] = useState<ProfileDraft | null>(null);
  const [draft, setDraft] = useState<ProfileDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [meta, setMeta] = useState<FormDataResponse | null>(null);
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [metaReloadKey, setMetaReloadKey] = useState(0);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      return;
    }
    let active = true;
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const data = await api.me(token, controller.signal);
        if (!active || controller.signal.aborted) {
          return;
        }
        setProfile(data);
        updateUser(data);
        const nextDraft = profileToDraft(data);
        setInitialDraft(nextDraft);
        setDraft(nextDraft);
      } catch (err: unknown) {
        if (!active || controller.signal.aborted || isAbortError(err)) {
          return;
        }
        if (err instanceof ApiError && err.status === 401) {
          logout();
          return;
        }
        setLoadError(
          err instanceof Error && err.message
            ? err.message
            : "Не удалось загрузить профиль.",
        );
      } finally {
        if (active && !controller.signal.aborted) {
          setLoading(false);
        }
      }
    };
    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [token, logout, updateUser, reloadKey]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const load = async () => {
      setMetaLoading(true);
      setMetaError(null);
      try {
        const data = await api.getFormData(controller.signal);
        if (active && !controller.signal.aborted) {
          setMeta(data);
        }
      } catch (err: unknown) {
        if (!active || controller.signal.aborted || isAbortError(err)) {
          return;
        }
        setMeta(null);
        setMetaError(
          err instanceof Error && err.message
            ? err.message
            : "Не удалось загрузить справочники профиля.",
        );
      } finally {
        if (active && !controller.signal.aborted) {
          setMetaLoading(false);
        }
      }
    };
    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [metaReloadKey]);

  const update = useMemo(
    () => (initialDraft ? buildProfileUpdate(initialDraft, draft) : {}),
    [initialDraft, draft],
  );
  const changedFields = Object.keys(update);

  const optionEquipment = useMemo(() => {
    const base = meta?.equipment ?? [];
    const extras = [...(initialDraft?.equipment ?? []), ...draft.equipment].filter(
      (item) => !base.includes(item),
    );
    return [...base, ...Array.from(new Set(extras))];
  }, [meta, initialDraft, draft]);

  const optionInjuries = useMemo(() => {
    const base = meta?.injuries ?? [];
    const extras = [...(initialDraft?.injuries ?? []), ...draft.injuries].filter(
      (item) => !base.includes(item),
    );
    return [...base, ...Array.from(new Set(extras))];
  }, [meta, initialDraft, draft]);

  const levelOptions = (meta?.levels as UserLevel[] | undefined) ?? PROFILE_LEVELS;

  const applyDraftChange = useCallback(
    <K extends keyof ProfileDraft,>(key: K, value: ProfileDraft[K]) => {
      setDraft((prev) => ({ ...prev, [key]: value }));
      setErrors((prev) => ({ ...prev, [key]: undefined }));
      setSaveError(null);
      setSaveSuccess(null);
    },
    [],
  );

  const handleReset = () => {
    if (initialDraft) {
      setDraft(initialDraft);
    }
    setErrors({});
    setSaveError(null);
    setSaveSuccess(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) {
      return;
    }
    const validation = validateProfileDraft(draft, {
      equipment: meta?.equipment,
      injuries: meta?.injuries,
      levels: meta?.levels as UserLevel[] | undefined,
    });
    setErrors(validation);
    if (hasProfileErrors(validation)) {
      return;
    }
    if (!hasProfileChanges(update)) {
      setSaveError("Вы не изменили ни одного поля профиля.");
      setSaveSuccess(null);
      return;
    }
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(null);
    try {
      const updated = await api.updateProfile(update, token);
      setProfile(updated);
      updateUser(updated);
      const nextDraft = profileToDraft(updated);
      setInitialDraft(nextDraft);
      setDraft(nextDraft);
      setErrors({});
      setSaveSuccess("Профиль сохранён. Новые параметры применятся при следующей генерации.");
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        return;
      }
      setSaveError(
        err instanceof Error && err.message
          ? err.message
          : "Не удалось сохранить профиль. Попробуйте ещё раз.",
      );
    } finally {
      setSaving(false);
    }
  };

  const displayed = profile ?? user;

  if (loading && !profile) {
    return (
      <div className="container" data-testid="profile-page">
        <div className="loading-block" role="status" data-testid="profile-loading">
          <span className="spinner" aria-hidden="true" />
          <span>Загружаем профиль…</span>
        </div>
      </div>
    );
  }

  if (loadError && !profile) {
    return (
      <div className="container" data-testid="profile-page">
        <div className="state-card state-card--error" role="alert" data-testid="profile-error">
          <AlertTriangle size={32} aria-hidden="true" />
          <h1>Не удалось загрузить профиль</h1>
          <p>{loadError}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setReloadKey((key) => key + 1)}
            data-testid="profile-retry"
          >
            <RotateCcw size={18} aria-hidden="true" />
            <span>Повторить загрузку</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container profile-view" data-testid="profile-page">
      <header className="page-header">
        <p className="eyebrow">Личный кабинет</p>
        <h1 className="page-title">Мой профиль</h1>
        <p className="page-subtitle">
          Данные учётной записи и параметры для персональных тренировок. Изменения сохраняются
          частично: неизменённые поля не отправляются, пустой список очищает значения.
        </p>
      </header>

      <div className="profile-layout">
        <section className="card account-card" aria-labelledby="profile-account-title" data-testid="profile-account">
          <h2 id="profile-account-title" className="card__title">
            <UserRound size={20} aria-hidden="true" />
            Учётная запись
          </h2>
          <dl className="info-list">
            <div>
              <dt>Имя</dt>
              <dd data-testid="profile-name">{displayed?.name ?? "—"}</dd>
            </div>
            <div>
              <dt>E-mail</dt>
              <dd data-testid="profile-email">
                <Mail size={16} aria-hidden="true" />
                <span>{displayed?.email ?? "—"}</span>
              </dd>
            </div>
            <div>
              <dt>Роль</dt>
              <dd>
                <span
                  className={`badge ${displayed?.role === "admin" ? "badge--warning" : "badge--primary"}`}
                  data-testid="profile-role"
                >
                  {displayed?.role === "admin" ? "Администратор" : "Пользователь"}
                </span>
              </dd>
            </div>
            <div>
              <dt>ID пользователя</dt>
              <dd data-testid="profile-id">#{displayed?.id ?? "—"}</dd>
            </div>
          </dl>

          <div className="profile-links">
            {displayed?.role === "admin" ? (
              <Link prefetch={false} href="/admin" className="btn btn-secondary" data-testid="profile-admin-link">
                <Settings size={18} aria-hidden="true" />
                <span>Администрирование</span>
              </Link>
            ) : null}
            <Link prefetch={false} href="/assistant" className="btn btn-secondary" data-testid="profile-assistant-link">
              <Bot size={18} aria-hidden="true" />
              <span>ИИ-помощник (MCP)</span>
            </Link>
            <Link prefetch={false}
              href="/forgot-password"
              className="btn btn-secondary"
              data-testid="profile-password-reset-link"
            >
              <ShieldCheck size={18} aria-hidden="true" />
              <span>Сменить пароль</span>
            </Link>
          </div>
        </section>

        <section className="card profile-current" aria-labelledby="profile-current-title" data-testid="profile-current">
          <h2 id="profile-current-title" className="card__title">
            <ShieldCheck size={20} aria-hidden="true" />
            Сохранённые параметры
          </h2>
          <dl className="info-list">
            <div>
              <dt>Уровень подготовки</dt>
              <dd data-testid="profile-current-level">
                {displayed?.level ? (
                  <span className="badge badge--primary">{LEVEL_LABELS[displayed.level] ?? displayed.level}</span>
                ) : (
                  <span className="muted">не указан</span>
                )}
              </dd>
            </div>
            <div>
              <dt>Инвентарь</dt>
              <dd data-testid="profile-current-equipment">
                {displayed?.equipment?.length ? (
                  <span className="badge-list">
                    {displayed.equipment.map((item) => (
                      <span key={item} className="badge badge--neutral">
                        {labelFor(EQUIPMENT_LABELS, item)}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="muted">не задан</span>
                )}
              </dd>
            </div>
            <div>
              <dt>Медицинские ограничения</dt>
              <dd data-testid="profile-current-injuries">
                {displayed?.injuries?.length ? (
                  <span className="badge-list">
                    {displayed.injuries.map((injury) => (
                      <span key={injury} className="badge badge--danger">
                        <AlertTriangle size={12} aria-hidden="true" />
                        {injury}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="muted">не заданы</span>
                )}
              </dd>
            </div>
          </dl>
          {profile ? (
            <p className="field-hint">
              Профиль загружен через GET /api/users/me. Сохранение выполняется через частичное
              обновление PUT /api/users/me/profile.
            </p>
          ) : null}
        </section>
      </div>

      <section className="card profile-form-card" aria-labelledby="profile-edit-title">
        <div className="section-header">
          <div>
            <h2 id="profile-edit-title" className="card__title">
              <Save size={20} aria-hidden="true" />
              Изменить параметры
            </h2>
            <p className="card__text">
              Отметьте нужные значения. Если снять все отметки в списке, будет отправлен пустой
              список <code>[]</code> и поле очистится в профиле.
            </p>
          </div>
        </div>

        {metaError ? (
          <div className="alert alert--warning" role="status" data-testid="profile-meta-error">
            <AlertTriangle size={18} aria-hidden="true" />
            <div className="alert__body">
              <span>Справочники недоступны: {metaError}. Показаны текущие значения профиля.</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setMetaReloadKey((key) => key + 1)}
                data-testid="profile-meta-retry"
              >
                <RotateCcw size={16} aria-hidden="true" />
                <span>Повторить</span>
              </button>
            </div>
          </div>
        ) : null}

        {metaLoading && !meta ? (
          <div className="loading-block loading-block--compact" role="status" data-testid="profile-meta-loading">
            <span className="spinner" aria-hidden="true" />
            <span>Загружаем справочники…</span>
          </div>
        ) : null}

        <form className="form profile-form" onSubmit={handleSubmit} noValidate data-testid="profile-form">
          {saveError ? (
            <div className="alert alert--error" role="alert" data-testid="profile-save-error">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>{saveError}</span>
            </div>
          ) : null}
          {saveSuccess ? (
            <div className="alert alert--success" role="status" data-testid="profile-save-success">
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>{saveSuccess}</span>
            </div>
          ) : null}

          <div className="field">
            <label className="field__label" htmlFor="profile-level">
              Уровень подготовки
            </label>
            <select
              id="profile-level"
              className={`input select${errors.level ? " input--invalid" : ""}`}
              value={draft.level}
              onChange={(event) => applyDraftChange("level", event.target.value as ProfileDraft["level"])}
              aria-invalid={errors.level ? "true" : undefined}
              aria-describedby={errors.level ? "profile-level-error" : "profile-level-hint"}
              data-testid="profile-level"
            >
              <option value="">Не указан (не менять)</option>
              {levelOptions.map((level) => (
                <option key={level} value={level}>
                  {LEVEL_LABELS[level] ?? level} ({level})
                </option>
              ))}
            </select>
            <p className="field-hint" id="profile-level-hint">
              Непереданное поле или null не меняет уровень в профиле.
            </p>
            {errors.level ? (
              <p className="field-error" id="profile-level-error" role="alert" data-testid="profile-level-error">
                {errors.level}
              </p>
            ) : null}
          </div>

          <fieldset className="form-fieldset">
            <legend className="form-fieldset__legend">Доступный инвентарь</legend>
            <p className="field-hint">
              Выбрано: <strong data-testid="profile-equipment-count">{draft.equipment.length}</strong>.
              {draft.equipment.length === 0
                ? " Пустой список очистит инвентарь в профиле ([])."
                : " Снимите отметки, чтобы убрать инвентарь."}
            </p>
            <div className="chip-group" role="group" aria-label="Доступный инвентарь">
              {optionEquipment.map((item) => {
                const selected = draft.equipment.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    className={`chip chip--equipment${selected ? " chip--selected" : ""}`}
                    aria-pressed={selected}
                    onClick={() =>
                      applyDraftChange("equipment", toggleInList(draft.equipment, item))
                    }
                    data-testid={`profile-equipment-${slugify(item)}`}
                  >
                    {selected ? <CheckCircle2 size={16} aria-hidden="true" /> : null}
                    <span>{labelFor(EQUIPMENT_LABELS, item)}</span>
                  </button>
                );
              })}
            </div>
            <div className="form-inline-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => applyDraftChange("equipment", [])}
                disabled={draft.equipment.length === 0}
                data-testid="profile-equipment-clear"
              >
                Очистить инвентарь
              </button>
            </div>
            {errors.equipment ? (
              <p className="field-error" role="alert" data-testid="profile-equipment-error">
                {errors.equipment}
              </p>
            ) : null}
          </fieldset>

          <fieldset className="form-fieldset">
            <legend className="form-fieldset__legend">Медицинские ограничения</legend>
            <p className="field-hint">
              Выбрано: <strong data-testid="profile-injuries-count">{draft.injuries.length}</strong>.
              {draft.injuries.length === 0
                ? " Пустой список очистит ограничения в профиле ([])."
                : " Эти ограничения будут учитываться при генерации."}
            </p>
            <div className="chip-group" role="group" aria-label="Медицинские ограничения">
              {optionInjuries.map((injury) => {
                const selected = draft.injuries.includes(injury);
                return (
                  <button
                    key={injury}
                    type="button"
                    className={`chip chip--injury${selected ? " chip--selected" : ""}`}
                    aria-pressed={selected}
                    onClick={() =>
                      applyDraftChange("injuries", toggleInList(draft.injuries, injury))
                    }
                    data-testid={`profile-injury-${slugify(injury)}`}
                  >
                    {selected ? <CheckCircle2 size={16} aria-hidden="true" /> : null}
                    <span>{injury}</span>
                  </button>
                );
              })}
            </div>
            <div className="form-inline-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => applyDraftChange("injuries", [])}
                disabled={draft.injuries.length === 0}
                data-testid="profile-injuries-clear"
              >
                Очистить ограничения
              </button>
            </div>
            {errors.injuries ? (
              <p className="field-error" role="alert" data-testid="profile-injuries-error">
                {errors.injuries}
              </p>
            ) : null}
          </fieldset>

          <p className="diff-summary" data-testid="profile-diff-summary" role="status" aria-live="polite">
            {changedFields.length === 0
              ? "Изменений нет — поля не будут отправлены."
              : `Будут обновлены поля: ${changedFields.join(", ")}.`}
          </p>

          <div className="form-actions">
            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={saving || changedFields.length === 0}
              data-testid="profile-save"
            >
              {saving ? (
                <>
                  <span className="spinner spinner--sm" aria-hidden="true" />
                  <span>Сохраняем…</span>
                </>
              ) : (
                <>
                  <Save size={20} aria-hidden="true" />
                  <span>Сохранить изменения</span>
                </>
              )}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleReset}
              disabled={saving || changedFields.length === 0}
              data-testid="profile-reset"
            >
              <RotateCcw size={18} aria-hidden="true" />
              <span>Отменить изменения</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
