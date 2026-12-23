"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { ApiError, api } from "@/lib/api/client";
import type { SystemSettings, SystemSettingsInput } from "@/lib/api/types";
import {
  countActiveSettings,
  prepareSettingsInput,
  settingsToDraft,
  validateSettingsDraft,
  type SettingsDraft,
  type SettingsErrors,
} from "@/lib/admin";

interface SettingsManagerProps {
  token: string;
  onUnauthorized: () => void;
  onChanged: () => void;
}

const EMPTY_DRAFT: SettingsDraft = {
  name: "",
  weight_body: "0.7",
  weight_equip: "0.2",
  weight_level: "0.5",
  is_active: false,
};

function toPayloadFromItem(item: SystemSettings, isActive: boolean): SystemSettingsInput {
  return {
    name: item.name,
    weight_body: item.weight_body,
    weight_equip: item.weight_equip,
    weight_level: item.weight_level,
    is_active: isActive,
  };
}

export function SettingsManager({ token, onUnauthorized, onChanged }: SettingsManagerProps) {
  const [items, setItems] = useState<SystemSettings[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [draft, setDraft] = useState<SettingsDraft>(EMPTY_DRAFT);
  const [fieldErrors, setFieldErrors] = useState<SettingsErrors>({});
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const result = await api.listSettings({ skip: 0, limit: 100 }, token);
        if (active) {
          setItems(result.items);
        }
      } catch (error: unknown) {
        if (!active) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          onUnauthorized();
          return;
        }
        setItems([]);
        setLoadError(
          error instanceof Error && error.message
            ? error.message
            : "Не удалось загрузить профили весов.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [token, onUnauthorized, reloadKey]);

  const resetForm = useCallback(() => {
    setDraft(EMPTY_DRAFT);
    setFieldErrors({});
    setEditingId(null);
  }, []);

  const startEdit = (item: SystemSettings) => {
    setEditingId(item.id);
    setDraft(settingsToDraft(item));
    setFieldErrors({});
    setFormError(null);
    setFormSuccess(null);
    setActionError(null);
    setActionSuccess(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateSettingsDraft(draft);
    setFieldErrors(validation);
    if (Object.values(validation).some(Boolean)) {
      return;
    }
    setSaving(true);
    setFormError(null);
    setFormSuccess(null);
    try {
      const payload = prepareSettingsInput(draft);
      if (editingId === null) {
        await api.createSettings(payload, token);
        setFormSuccess(`Профиль весов «${payload.name}» создан.`);
      } else {
        await api.updateSettings(editingId, payload, token);
        setFormSuccess(`Профиль весов «${payload.name}» обновлён.`);
      }
      resetForm();
      setReloadKey((key) => key + 1);
      onChanged();
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        onUnauthorized();
        return;
      }
      setFormError(
        error instanceof Error && error.message
          ? error.message
          : "Не удалось сохранить профиль весов.",
      );
    } finally {
      setSaving(false);
    }
  };

  const runRowAction = async (
    item: SystemSettings,
    action: () => Promise<SystemSettings | unknown>,
    successMessage: string,
  ) => {
    setBusyId(item.id);
    setActionError(null);
    setActionSuccess(null);
    try {
      await action();
      setActionSuccess(successMessage);
      setReloadKey((key) => key + 1);
      onChanged();
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        onUnauthorized();
        return;
      }
      setActionError(
        error instanceof Error && error.message
          ? error.message
          : "Не удалось выполнить действие.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = (item: SystemSettings) => {
    const nextActive = !item.is_active;
    void runRowAction(
      item,
      () => api.updateSettings(item.id, toPayloadFromItem(item, nextActive), token),
      nextActive
        ? `Профиль «${item.name}» активирован — остальные профили деактивированы.`
        : `Профиль «${item.name}» деактивирован.`,
    );
  };

  const handleDelete = (item: SystemSettings) => {
    void runRowAction(
      item,
      () => api.deleteSettings(item.id, token),
      `Профиль «${item.name}» удалён.`,
    );
  };

  const activeCount = countActiveSettings(items);

  return (
    <section className="admin-panel" aria-labelledby="admin-settings-title" data-testid="admin-settings-panel">
      <div className="admin-panel__intro">
        <h3 id="admin-settings-title" className="section-title">
          Профили весов модели
        </h3>
        <p className="card__text">
          Веса k-NN-ранжирования: близость по телу, инвентарю и уровню (каждый от 0 до 1). В
          системе всегда должен оставаться ровно один активный профиль; при активации другого
          остальные деактивируются автоматически.
        </p>
      </div>

      <div className="settings-invariant" data-testid="admin-settings-invariant">
        <span className={`badge ${activeCount === 1 ? "badge--success" : "badge--warning"}`}>
          <CircleDot size={12} aria-hidden="true" />
          Активных профилей: <span data-testid="admin-settings-active-count">{activeCount}</span>
        </span>
        {activeCount !== 1 ? (
          <span className="field-error" role="alert">
            Нарушен инвариант: должен быть ровно один активный профиль весов.
          </span>
        ) : (
          <span className="muted">Инвариант «ровно один активный профиль» соблюдён.</span>
        )}
      </div>

      {actionError ? (
        <div className="alert alert--error" role="alert" data-testid="admin-settings-action-error">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      ) : null}
      {actionSuccess ? (
        <div className="alert alert--success" role="status" data-testid="admin-settings-action-success">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{actionSuccess}</span>
        </div>
      ) : null}
      {formError ? (
        <div className="alert alert--error" role="alert" data-testid="admin-settings-error">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}
      {formSuccess ? (
        <div className="alert alert--success" role="status" data-testid="admin-settings-success">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{formSuccess}</span>
        </div>
      ) : null}

      <div className="admin-panel__grid">
        <div className="card admin-list-card">
          <div className="section-header">
            <h4 className="card__title">Профили</h4>
            <span className="badge badge--neutral" data-testid="admin-settings-count">
              {loading ? "…" : items.length}
            </span>
          </div>

          {loading ? (
            <div className="loading-block loading-block--compact" role="status" data-testid="admin-settings-loading">
              <span className="spinner" aria-hidden="true" />
              <span>Загружаем профили весов…</span>
            </div>
          ) : loadError ? (
            <div className="alert alert--error" role="alert" data-testid="admin-settings-load-error">
              <AlertTriangle size={18} aria-hidden="true" />
              <div className="alert__body">
                <span>{loadError}</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setReloadKey((key) => key + 1)}
                  data-testid="admin-settings-retry"
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  <span>Повторить</span>
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <p className="muted" data-testid="admin-settings-empty">
              Профилей весов нет. Создайте активный профиль — без него генерация невозможна.
            </p>
          ) : (
            <ul className="admin-list" data-testid="admin-settings-list">
              {items.map((item) => {
                const isBusy = busyId === item.id;
                return (
                  <li key={item.id} className="admin-row" data-testid={`admin-settings-row-${item.id}`}>
                    <div className="admin-row__main">
                      <p className="admin-row__title">
                        {item.name}
                        <span className="admin-row__id">#{item.id}</span>
                        {item.is_active ? (
                          <span className="badge badge--success" data-testid={`admin-settings-active-badge-${item.id}`}>
                            Активен
                          </span>
                        ) : (
                          <span className="badge badge--neutral">Неактивен</span>
                        )}
                      </p>
                      <p className="admin-row__meta admin-row__meta--weights">
                        <span>body: <strong>{item.weight_body}</strong></span>
                        <span>equip: <strong>{item.weight_equip}</strong></span>
                        <span>level: <strong>{item.weight_level}</strong></span>
                      </p>
                    </div>
                    <div className="admin-row__actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => startEdit(item)}
                        disabled={isBusy || saving}
                        aria-label={`Редактировать профиль: ${item.name}`}
                        data-testid={`admin-settings-edit-${item.id}`}
                      >
                        <Pencil size={16} aria-hidden="true" />
                        <span>Изменить</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleToggleActive(item)}
                        disabled={isBusy || saving}
                        aria-label={
                          item.is_active
                            ? `Деактивировать профиль: ${item.name}`
                            : `Активировать профиль: ${item.name}`
                        }
                        data-testid={`admin-settings-toggle-${item.id}`}
                      >
                        <CircleDot size={16} aria-hidden="true" />
                        <span>
                          {isBusy ? "…" : item.is_active ? "Деактивировать" : "Активировать"}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-soft btn-sm"
                        onClick={() => handleDelete(item)}
                        disabled={isBusy || saving}
                        aria-label={`Удалить профиль: ${item.name}`}
                        data-testid={`admin-settings-delete-${item.id}`}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                        <span>Удалить</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <form className="card admin-form" onSubmit={handleSubmit} noValidate data-testid="admin-settings-form">
          <h4 className="card__title">
            <SlidersHorizontal size={20} aria-hidden="true" />
            {editingId === null ? "Создать профиль весов" : `Редактировать #${editingId}`}
          </h4>

          <div className="field">
            <label className="field__label" htmlFor="admin-settings-name">
              Название <span className="required-mark">*</span>
            </label>
            <input
              id="admin-settings-name"
              type="text"
              className={`input${fieldErrors.name ? " input--invalid" : ""}`}
              value={draft.name}
              maxLength={100}
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, name: event.target.value }));
                setFieldErrors((prev) => ({ ...prev, name: undefined }));
              }}
              aria-invalid={fieldErrors.name ? "true" : undefined}
              aria-describedby={fieldErrors.name ? "admin-settings-name-error" : undefined}
              disabled={saving}
              data-testid="admin-settings-name"
            />
            {fieldErrors.name ? (
              <p className="field-error" id="admin-settings-name-error" role="alert">
                {fieldErrors.name}
              </p>
            ) : null}
          </div>

          <div className="weight-fields">
            {(
              [
                ["weight_body", "Вес собственного веса", "admin-settings-weight-body"],
                ["weight_equip", "Вес инвентаря", "admin-settings-weight-equip"],
                ["weight_level", "Вес уровня", "admin-settings-weight-level"],
              ] as const
            ).map(([field, label, testId]) => (
              <div className="field" key={field}>
                <label className="field__label" htmlFor={testId}>
                  {label}
                </label>
                <input
                  id={testId}
                  type="text"
                  inputMode="decimal"
                  className={`input${fieldErrors[field] ? " input--invalid" : ""}`}
                  value={draft[field]}
                  onChange={(event) => {
                    setDraft((prev) => ({ ...prev, [field]: event.target.value }));
                    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
                  }}
                  aria-invalid={fieldErrors[field] ? "true" : undefined}
                  aria-describedby={fieldErrors[field] ? `${testId}-error` : undefined}
                  disabled={saving}
                  data-testid={testId}
                />
                {fieldErrors[field] ? (
                  <p className="field-error" id={`${testId}-error`} role="alert">
                    {fieldErrors[field]}
                  </p>
                ) : null}
              </div>
            ))}
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={draft.is_active}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, is_active: event.target.checked }))
              }
              disabled={saving}
              data-testid="admin-settings-is-active"
            />
            <span>Сделать профиль активным (остальные будут деактивированы)</span>
          </label>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving} data-testid="admin-settings-submit">
              {editingId === null ? <Plus size={18} aria-hidden="true" /> : <Save size={18} aria-hidden="true" />}
              <span>
                {saving
                  ? "Сохраняем…"
                  : editingId === null
                    ? "Создать профиль"
                    : "Сохранить изменения"}
              </span>
            </button>
            {editingId !== null ? (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={resetForm}
                disabled={saving}
                data-testid="admin-settings-cancel"
              >
                <X size={18} aria-hidden="true" />
                <span>Отмена</span>
              </button>
            ) : null}
          </div>
        </form>
      </div>
    </section>
  );
}
