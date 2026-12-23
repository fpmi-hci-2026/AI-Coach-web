"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { ApiError, api } from "@/lib/api/client";
import type { DifficultyWord } from "@/lib/api/types";
import {
  prepareDifficultyWordInput,
  validateDifficultyWordDraft,
  type DifficultyWordDraft,
  type DifficultyWordErrors,
} from "@/lib/admin";

interface DifficultyWordsManagerProps {
  token: string;
  onUnauthorized: () => void;
  onChanged: () => void;
}

const EMPTY_DRAFT: DifficultyWordDraft = { word: "", difficulty_mod: "" };

export function DifficultyWordsManager({
  token,
  onUnauthorized,
  onChanged,
}: DifficultyWordsManagerProps) {
  const [items, setItems] = useState<DifficultyWord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [draft, setDraft] = useState<DifficultyWordDraft>(EMPTY_DRAFT);
  const [fieldErrors, setFieldErrors] = useState<DifficultyWordErrors>({});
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
        const result = await api.listDifficultyWords({ skip: 0, limit: 100 }, token);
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
            : "Не удалось загрузить слова сложности.",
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

  const startEdit = (item: DifficultyWord) => {
    setEditingId(item.id);
    setDraft({ word: item.word, difficulty_mod: String(item.difficulty_mod) });
    setFieldErrors({});
    setFormError(null);
    setFormSuccess(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateDifficultyWordDraft(draft);
    setFieldErrors(validation);
    if (Object.values(validation).some(Boolean)) {
      return;
    }
    setSaving(true);
    setFormError(null);
    setFormSuccess(null);
    try {
      const payload = prepareDifficultyWordInput(draft);
      if (editingId === null) {
        await api.createDifficultyWord(payload, token);
        setFormSuccess(`Слово «${payload.word}» создано.`);
      } else {
        await api.updateDifficultyWord(editingId, payload, token);
        setFormSuccess(`Слово «${payload.word}» обновлено.`);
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
          : "Не удалось сохранить слово сложности.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: DifficultyWord) => {
    setDeletingId(item.id);
    setFormError(null);
    setFormSuccess(null);
    try {
      await api.deleteDifficultyWord(item.id, token);
      if (editingId === item.id) {
        resetForm();
      }
      setFormSuccess(`Слово «${item.word}» удалено.`);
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
          : "Не удалось удалить слово сложности.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="admin-panel" aria-labelledby="admin-word-title" data-testid="admin-word-panel">
      <div className="admin-panel__intro">
        <h3 id="admin-word-title" className="section-title">
          Слова-модификаторы сложности
        </h3>
        <p className="card__text">
          Слова из названий упражнений (например, tempo, pause) корректируют оценку сложности в
          рекомендательном ядре. Значение модификатора — число ≥ 0.
        </p>
      </div>

      {formError ? (
        <div className="alert alert--error" role="alert" data-testid="admin-word-error">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}
      {formSuccess ? (
        <div className="alert alert--success" role="status" data-testid="admin-word-success">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{formSuccess}</span>
        </div>
      ) : null}

      <div className="admin-panel__grid">
        <div className="card admin-list-card">
          <div className="section-header">
            <h4 className="card__title">Список слов</h4>
            <span className="badge badge--neutral" data-testid="admin-word-count">
              {loading ? "…" : items.length}
            </span>
          </div>

          {loading ? (
            <div className="loading-block loading-block--compact" role="status" data-testid="admin-word-loading">
              <span className="spinner" aria-hidden="true" />
              <span>Загружаем слова сложности…</span>
            </div>
          ) : loadError ? (
            <div className="alert alert--error" role="alert" data-testid="admin-word-load-error">
              <AlertTriangle size={18} aria-hidden="true" />
              <div className="alert__body">
                <span>{loadError}</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setReloadKey((key) => key + 1)}
                  data-testid="admin-word-retry"
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  <span>Повторить</span>
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <p className="muted" data-testid="admin-word-empty">
              Слов сложности пока нет — добавьте первое.
            </p>
          ) : (
            <ul className="admin-list" data-testid="admin-word-list">
              {items.map((item) => (
                <li key={item.id} className="admin-row" data-testid={`admin-word-row-${item.id}`}>
                  <div className="admin-row__main">
                    <p className="admin-row__title">
                      <code className="flag-code">{item.word}</code>
                      <span className="admin-row__id">#{item.id}</span>
                    </p>
                    <p className="admin-row__meta">
                      Модификатор сложности: <strong>{item.difficulty_mod}</strong>
                    </p>
                  </div>
                  <div className="admin-row__actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => startEdit(item)}
                      aria-label={`Редактировать слово: ${item.word}`}
                      data-testid={`admin-word-edit-${item.id}`}
                    >
                      <Pencil size={16} aria-hidden="true" />
                      <span>Изменить</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-soft btn-sm"
                      onClick={() => void handleDelete(item)}
                      disabled={deletingId === item.id || saving}
                      aria-label={`Удалить слово: ${item.word}`}
                      data-testid={`admin-word-delete-${item.id}`}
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

        <form className="card admin-form" onSubmit={handleSubmit} noValidate data-testid="admin-word-form">
          <h4 className="card__title">
            <BookOpen size={20} aria-hidden="true" />
            {editingId === null ? "Добавить слово" : `Редактировать #${editingId}`}
          </h4>

          <div className="field">
            <label className="field__label" htmlFor="admin-word-word">
              Слово <span className="required-mark">*</span>
            </label>
            <input
              id="admin-word-word"
              type="text"
              className={`input${fieldErrors.word ? " input--invalid" : ""}`}
              value={draft.word}
              maxLength={100}
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, word: event.target.value }));
                setFieldErrors((prev) => ({ ...prev, word: undefined }));
              }}
              aria-invalid={fieldErrors.word ? "true" : undefined}
              aria-describedby={fieldErrors.word ? "admin-word-word-error" : undefined}
              disabled={saving}
              data-testid="admin-word-word"
            />
            {fieldErrors.word ? (
              <p className="field-error" id="admin-word-word-error" role="alert">
                {fieldErrors.word}
              </p>
            ) : null}
          </div>

          <div className="field">
            <label className="field__label" htmlFor="admin-word-mod">
              Модификатор сложности <span className="required-mark">*</span>
            </label>
            <input
              id="admin-word-mod"
              type="text"
              inputMode="decimal"
              className={`input${fieldErrors.difficulty_mod ? " input--invalid" : ""}`}
              value={draft.difficulty_mod}
              placeholder="Например, 0.7"
              onChange={(event) => {
                setDraft((prev) => ({ ...prev, difficulty_mod: event.target.value }));
                setFieldErrors((prev) => ({ ...prev, difficulty_mod: undefined }));
              }}
              aria-invalid={fieldErrors.difficulty_mod ? "true" : undefined}
              aria-describedby={
                fieldErrors.difficulty_mod ? "admin-word-mod-error" : "admin-word-mod-hint"
              }
              disabled={saving}
              data-testid="admin-word-mod"
            />
            <p className="field-hint" id="admin-word-mod-hint">
              Неотрицательное число, можно с запятой или точкой.
            </p>
            {fieldErrors.difficulty_mod ? (
              <p className="field-error" id="admin-word-mod-error" role="alert">
                {fieldErrors.difficulty_mod}
              </p>
            ) : null}
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving} data-testid="admin-word-submit">
              {editingId === null ? <Plus size={18} aria-hidden="true" /> : <Save size={18} aria-hidden="true" />}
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
                data-testid="admin-word-cancel"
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
