"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  RotateCcw,
  X,
} from "lucide-react";
import { ApiError, api, parseContentRange } from "@/lib/api/client";
import type { Exercise } from "@/lib/api/types";
import { pageForSkip, totalPages } from "@/lib/history";
import {
  EQUIPMENT_LABELS,
  EXERCISE_TYPE_LABELS,
  LEVEL_LABELS,
  MUSCLE_LABELS,
  labelFor,
} from "@/lib/labels";

const EXERCISES_PAGE_SIZE = 10;

interface ExercisesManagerProps {
  token: string;
  onUnauthorized: () => void;
}

export function ExercisesManager({ token, onUnauthorized }: ExercisesManagerProps) {
  const [items, setItems] = useState<Exercise[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [skip, setSkip] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selected, setSelected] = useState<Exercise | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const result = await api.listAdminExercises(
          { skip, limit: EXERCISES_PAGE_SIZE },
          token,
        );
        if (!active) {
          return;
        }
        setItems(result.items);
        setTotal(parseContentRange(result.contentRange));
      } catch (error: unknown) {
        if (!active) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          onUnauthorized();
          return;
        }
        setItems([]);
        setTotal(null);
        setLoadError(
          error instanceof Error && error.message
            ? error.message
            : "Не удалось загрузить упражнения.",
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
  }, [token, onUnauthorized, skip, reloadKey]);

  const openExercise = async (exerciseId: number) => {
    setSelectedId(exerciseId);
    setDetailLoading(true);
    setDetailError(null);
    setSelected(null);
    try {
      const data = await api.getAdminExercise(exerciseId, token);
      setSelected(data);
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        onUnauthorized();
        return;
      }
      setDetailError(
        error instanceof Error && error.message
          ? error.message
          : "Не удалось загрузить карточку упражнения.",
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setSelectedId(null);
    setSelected(null);
    setDetailError(null);
    setDetailLoading(false);
  };

  const pages = totalPages(total, EXERCISES_PAGE_SIZE);
  const currentPage = pageForSkip(skip, EXERCISES_PAGE_SIZE);
  const hasPrev = skip > 0 && !loading;
  const hasNext =
    !loading &&
    (total !== null ? skip + EXERCISES_PAGE_SIZE < total : items.length >= EXERCISES_PAGE_SIZE);
  const featureEntries = selected?.features ? Object.entries(selected.features) : [];

  return (
    <section className="admin-panel" aria-labelledby="admin-exercises-title" data-testid="admin-exercises-panel">
      <div className="admin-panel__intro">
        <h3 id="admin-exercises-title" className="section-title">
          Упражнения каталога
        </h3>
        <p className="card__text">
          Просмотр каталога и карточки упражнения через /api/admin/exercises и
          /api/admin/exercises/&#123;id&#125;. Данные каталога только для чтения.
        </p>
      </div>

      <div className="admin-panel__grid">
        <div className="card admin-list-card">
          <div className="section-header">
            <h4 className="card__title">
              <ListChecks size={20} aria-hidden="true" />
              Каталог
            </h4>
            <span className="badge badge--neutral" data-testid="admin-exercises-count">
              {loading ? "…" : `Всего: ${total ?? items.length}`}
            </span>
          </div>

          {loading ? (
            <div className="loading-block loading-block--compact" role="status" data-testid="admin-exercises-loading">
              <span className="spinner" aria-hidden="true" />
              <span>Загружаем упражнения…</span>
            </div>
          ) : loadError ? (
            <div className="alert alert--error" role="alert" data-testid="admin-exercises-load-error">
              <AlertTriangle size={18} aria-hidden="true" />
              <div className="alert__body">
                <span>{loadError}</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setReloadKey((key) => key + 1)}
                  data-testid="admin-exercises-retry"
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  <span>Повторить</span>
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <p className="muted" data-testid="admin-exercises-empty">
              Упражнения не найдены.
            </p>
          ) : (
            <>
              <ul className="admin-list" data-testid="admin-exercises-list">
                {items.map((exercise) => (
                  <li
                    key={exercise.id}
                    className="admin-row"
                    data-testid={`admin-exercise-row-${exercise.id}`}
                  >
                    <div className="admin-row__main">
                      <p className="admin-row__title">
                        {exercise.title}
                        <span className="admin-row__id">#{exercise.id}</span>
                      </p>
                      <p className="admin-row__meta">
                        <span>{labelFor(MUSCLE_LABELS, exercise.body_part)}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{labelFor(EQUIPMENT_LABELS, exercise.equipment)}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{LEVEL_LABELS[exercise.level] ?? exercise.level}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{labelFor(EXERCISE_TYPE_LABELS, exercise.type)}</span>
                      </p>
                    </div>
                    <div className="admin-row__actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => void openExercise(exercise.id)}
                        aria-label={`Открыть карточку упражнения: ${exercise.title}`}
                        data-testid={`admin-exercise-open-${exercise.id}`}
                      >
                        <ListChecks size={16} aria-hidden="true" />
                        <span>Карточка</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <nav className="pagination" aria-label="Постраничная навигация упражнений">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    closeDetail();
                    setSkip((value) => Math.max(0, value - EXERCISES_PAGE_SIZE));
                  }}
                  disabled={!hasPrev}
                  data-testid="admin-exercises-prev"
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                  <span>Назад</span>
                </button>
                <span className="pagination__label" aria-live="polite" data-testid="admin-exercises-page">
                  {currentPage}
                  {pages !== null ? ` / ${pages}` : ""}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    closeDetail();
                    setSkip((value) => value + EXERCISES_PAGE_SIZE);
                  }}
                  disabled={!hasNext}
                  data-testid="admin-exercises-next"
                >
                  <span>Вперёд</span>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </nav>
            </>
          )}
        </div>

        <div className="card admin-detail-card" aria-live="polite">
          {selectedId === null ? (
            <p className="muted" data-testid="admin-exercise-detail-empty">
              Выберите упражнение и нажмите «Карточка», чтобы увидеть описание и признаки.
            </p>
          ) : detailLoading ? (
            <div className="loading-block loading-block--compact" role="status" data-testid="admin-exercise-detail-loading">
              <span className="spinner" aria-hidden="true" />
              <span>Загружаем карточку упражнения #{selectedId}…</span>
            </div>
          ) : detailError ? (
            <div className="alert alert--error" role="alert" data-testid="admin-exercise-detail-error">
              <AlertTriangle size={18} aria-hidden="true" />
              <div className="alert__body">
                <span>{detailError}</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => void openExercise(selectedId)}
                  data-testid="admin-exercise-detail-retry"
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  <span>Повторить</span>
                </button>
              </div>
            </div>
          ) : selected ? (
            <article data-testid="admin-exercise-detail">
              <div className="section-header">
                <h4 className="card__title" data-testid="admin-exercise-detail-title">
                  {selected.title}
                </h4>
                <button
                  type="button"
                  className="icon-button"
                  onClick={closeDetail}
                  aria-label="Закрыть карточку упражнения"
                  data-testid="admin-exercise-detail-close"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
              <dl className="info-list">
                <div>
                  <dt>ID упражнения</dt>
                  <dd>#{selected.id}</dd>
                </div>
                <div>
                  <dt>Группа мышц</dt>
                  <dd>{labelFor(MUSCLE_LABELS, selected.body_part)}</dd>
                </div>
                <div>
                  <dt>Инвентарь</dt>
                  <dd>{labelFor(EQUIPMENT_LABELS, selected.equipment)}</dd>
                </div>
                <div>
                  <dt>Уровень</dt>
                  <dd>{LEVEL_LABELS[selected.level] ?? selected.level}</dd>
                </div>
                <div>
                  <dt>Тип</dt>
                  <dd>{labelFor(EXERCISE_TYPE_LABELS, selected.type)}</dd>
                </div>
                <div>
                  <dt>Тип движения</dt>
                  <dd>{selected.is_compound === 1 ? "Базовое (compound)" : "Изолирующее"}</dd>
                </div>
              </dl>
              <p className="card__text">
                {selected.desc?.trim() || "Описание техники выполнения не указано."}
              </p>
              <div data-testid="admin-exercise-detail-features">
                <h5 className="admin-detail-card__subtitle">Признаки (features)</h5>
                {featureEntries.length > 0 ? (
                  <dl className="features-list">
                    {featureEntries.map(([key, value]) => (
                      <div key={key}>
                        <dt>{key}</dt>
                        <dd>{String(value)}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="muted">Признаки не указаны.</p>
                )}
              </div>
            </article>
          ) : null}
        </div>
      </div>
    </section>
  );
}
