"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { ApiError } from "@/lib/api/client";
import {
  prepareReferenceInput,
  validateReferenceDraft,
  type ReferenceDraft,
  type ReferenceErrors,
} from "@/lib/admin";

export interface ReferenceItem {
  id: number;
  name: string;
  word: string;
}

interface SimpleReferenceManagerProps {
  testIdPrefix: string;
  title: string;
  description: string;
  itemLabel: string;
  emptyText: string;
  token: string;
  load: (token: string) => Promise<{ items: ReferenceItem[] }>;
  create: (input: { name: string; word: string }, token: string) => Promise<ReferenceItem>;
  update: (
    id: number,
    input: { name: string; word: string },
    token: string,
  ) => Promise<ReferenceItem>;
  remove: (id: number, token: string) => Promise<unknown>;
  onUnauthorized: () => void;
  onChanged: () => void;
}

const EMPTY_DRAFT: ReferenceDraft = { name: "", word: "" };

export function SimpleReferenceManager({
  testIdPrefix,
  title,
  description,
  itemLabel,
  emptyText,
  token,
  load,
  create,
  update,
  remove,
  onUnauthorized,
  onChanged,
}: SimpleReferenceManagerProps) {
  const [items, setItems] = useState<ReferenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [draft, setDraft] = useState<ReferenceDraft>(EMPTY_DRAFT);
  const [fieldErrors, setFieldErrors] = useState<ReferenceErrors>({});
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const result = await load(token);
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
            : "Не удалось загрузить список.",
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
  }, [load, token, onUnauthorized, reloadKey]);

  const resetForm = useCallback(() => {
    setDraft(EMPTY_DRAFT);
    setFieldErrors({});
    setEditingId(null);
  }, []);

  const startEdit = (item: ReferenceItem) => {
    setEditingId(item.id);
    setDraft({ name: item.name, word: item.word });
    setFieldErrors({});
    setFormError(null);
    setFormSuccess(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateReferenceDraft(draft);
    setFieldErrors(validation);
    if (Object.values(validation).some(Boolean)) {
      return;
    }
    const payload = prepareReferenceInput(draft);
    setSaving(true);
    setFormError(null);
    setFormSuccess(null);
    try {
      if (editingId === null) {
        await create(payload, token);
        setFormSuccess(`Запись «${payload.name}» создана.`);
      } else {
        await update(editingId, payload, token);
        setFormSuccess(`Запись «${payload.name}» обновлена.`);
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
          : "Не удалось сохранить запись.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: ReferenceItem) => {
    setDeletingId(item.id);
    setFormError(null);
    setFormSuccess(null);
    try {
      await remove(item.id, token);
      if (editingId === item.id) {
        resetForm();
      }
      setFormSuccess(`Запись «${item.name}» удалена.`);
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
          : "Не удалось удалить запись.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      className="admin-panel"
      aria-labelledby={`${testIdPrefix}-title`}
      data-testid={`${testIdPrefix}-panel`}
    >
      <div className="admin-panel__intro">
        <h3 id={`${testIdPrefix}-title`} className="section-title">
          {title}
        </h3>
        <p className="card__text">{description}</p>
      </div>

      {formError ? (
        <div className="alert alert--error" role="alert" data-testid={`${testIdPrefix}-error`}>
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}
      {formSuccess ? (
        <div className="alert alert--success" role="status" data-testid={`${testIdPrefix}-success`}>
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{formSuccess}</span>
        </div>
      ) : null}

      <div className="admin-panel__grid">
        <div className="card admin-list-card">
          <div className="section-header">
            <h4 className="card__title">Список</h4>
            <span className="badge badge--neutral" data-testid={`${testIdPrefix}-count`}>
              {loading ? "…" : items.length}
            </span>
          </div>

          {loading ? (
            <div className="loading-block loading-block--compact" role="status" data-testid={`${testIdPrefix}-loading`}>
              <span className="spinner" aria-hidden="true" />
              <span>Загружаем список…</span>
            </div>
          ) : loadError ? (
            <div className="alert alert--error" role="alert" data-testid={`${testIdPrefix}-load-error`}>
              <AlertTriangle size={18} aria-hidden="true" />
              <div className="alert__body">
                <span>{loadError}</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setReloadKey((key) => key + 1)}
                  data-testid={`${testIdPrefix}-retry`}
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  <span>Повторить</span>
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <p className="muted" data-testid={`${testIdPrefix}-empty`}>
              {emptyText}
            </p>
          ) : (
            <ul className="admin-list" data-testid={`${testIdPrefix}-list`}>
              {items.map((item) => (
                <li key={item.id} className="admin-row" data-testid={`${testIdPrefix}-row-${item.id}`}>
                  <div className="admin-row__main">
                    <p className="admin-row__title">
                      {item.name}
                      <span className="admin-row__id">#{item.id}</span>
                    </p>
                    <p className="admin-row__meta">
                      Слово/флаг: <code className="flag-code">{item.word}</code>
                    </p>
                  </div>
                  <div className="admin-row__actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => startEdit(item)}
                      aria-label={`Редактировать: ${item.name}`}
                      data-testid={`${testIdPrefix}-edit-${item.id}`}
                    >
                      <Pencil size={16} aria-hidden="true" />
                      <span>Изменить</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-soft btn-sm"
                      onClick={() => void handleDelete(item)}
                      disabled={deletingId === item.id || saving}
                      aria-label={`Удалить: ${item.name}`}
                      data-testid={`${testIdPrefix}-delete-${item.id}`}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                      <span>{deletingId === item.id ? "Удаляем…" : "Удалить"}</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <form
          className="card admin-form"
          onSubmit={handleSubmit}
          noValidate
          data-testid={`${testIdPrefix}-form`}
        >
          <h4 className="card__title">
            {editingId === null ? (
              <>
                <Plus size={20} aria-hidden="true" />
                Добавить {itemLabel}
              </>
            ) : (
              <>
                <Pencil size={20} aria-hidden="true" />
                Редактировать #{editingId}
              </>
            )}
          </h4>

          <div className="field">
            <label className="field__label" htmlFor={`${testIdPrefix}-name`}>
              Название <span className="required-mark">*</span>
            </label>
            <input
              id={`${testIdPrefix}-name`}
              type="text"
              className={`input${fieldErrors.name ? " input--invalid" : ""}`}
              value={draft.name}
              maxLength={100}
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, name: event.target.value }));
                setFieldErrors((prev) => ({ ...prev, name: undefined }));
              }}
              aria-invalid={fieldErrors.name ? "true" : undefined}
              aria-describedby={fieldErrors.name ? `${testIdPrefix}-name-error` : undefined}
              disabled={saving}
              data-testid={`${testIdPrefix}-name`}
            />
            {fieldErrors.name ? (
              <p className="field-error" id={`${testIdPrefix}-name-error`} role="alert">
                {fieldErrors.name}
              </p>
            ) : null}
          </div>

          <div className="field">
            <label className="field__label" htmlFor={`${testIdPrefix}-word`}>
              Слово / флаг <span className="required-mark">*</span>
            </label>
            <input
              id={`${testIdPrefix}-word`}
              type="text"
              className={`input${fieldErrors.word ? " input--invalid" : ""}`}
              value={draft.word}
              maxLength={100}
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, word: event.target.value }));
                setFieldErrors((prev) => ({ ...prev, word: undefined }));
              }}
              aria-invalid={fieldErrors.word ? "true" : undefined}
              aria-describedby={fieldErrors.word ? `${testIdPrefix}-word-error` : undefined}
              disabled={saving}
              data-testid={`${testIdPrefix}-word`}
            />
            {fieldErrors.word ? (
              <p className="field-error" id={`${testIdPrefix}-word-error`} role="alert">
                {fieldErrors.word}
              </p>
            ) : null}
          </div>

          <div className="form-actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving}
              data-testid={`${testIdPrefix}-submit`}
            >
              {editingId === null ? (
                <Plus size={18} aria-hidden="true" />
              ) : (
                <Save size={18} aria-hidden="true" />
              )}
              <span>
                {saving
                  ? "Сохраняем…"
                  : editingId === null
                    ? "Создать"
                    : "Сохранить изменения"}
              </span>
            </button>
            {editingId !== null ? (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={resetForm}
                disabled={saving}
                data-testid={`${testIdPrefix}-cancel`}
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
