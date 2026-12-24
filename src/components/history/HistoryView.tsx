"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Dumbbell,
  History,
  RotateCcw,
  Sparkles,
  Star,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ApiError, api, parseContentRange } from "@/lib/api/client";
import type { WorkoutHistoryEntry, WorkoutStats } from "@/lib/api/types";
import { formatAverageRating, formatDateTime, formatMinutes } from "@/lib/format";
import {
  DEFAULT_STATS_PERIOD,
  HISTORY_PAGE_SIZE,
  STATS_PERIODS,
  canGoNext,
  canGoPrev,
  describeHistoryExercise,
  getHistoryEntryStats,
  muscleBreakdown,
  pageForSkip,
  totalPages,
} from "@/lib/history";
import { LEVEL_LABELS, MUSCLE_LABELS, labelFor } from "@/lib/labels";

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

function periodLabel(days: number): string {
  if (days === 7) return "7 дней";
  if (days === 30) return "30 дней";
  if (days === 90) return "90 дней";
  if (days === 365) return "365 дней";
  return `${days} дн.`;
}

export function HistoryView() {
  const { token, logout } = useAuth();

  const [items, setItems] = useState<WorkoutHistoryEntry[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [skip, setSkip] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());

  const [stats, setStats] = useState<WorkoutStats | null>(null);
  const [statsPeriod, setStatsPeriod] = useState<number>(DEFAULT_STATS_PERIOD);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [statsReloadKey, setStatsReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await api.getWorkoutHistory(
          { skip, limit: HISTORY_PAGE_SIZE },
          token ?? "",
          controller.signal,
        );
        if (!active || controller.signal.aborted) {
          return;
        }
        setItems(result.items);
        setTotal(parseContentRange(result.contentRange));
      } catch (err: unknown) {
        if (!active || controller.signal.aborted || isAbortError(err)) {
          return;
        }
        if (err instanceof ApiError && err.status === 401) {
          logout();
          return;
        }
        setItems([]);
        setTotal(null);
        setError(
          err instanceof Error && err.message
            ? err.message
            : "Не удалось загрузить историю тренировок.",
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
  }, [token, logout, skip, reloadKey]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const load = async () => {
      setStatsLoading(true);
      setStatsError(null);
      try {
        const result = await api.getWorkoutStats(statsPeriod, token ?? "", controller.signal);
        if (active && !controller.signal.aborted) {
          setStats(result);
        }
      } catch (err: unknown) {
        if (!active || controller.signal.aborted || isAbortError(err)) {
          return;
        }
        if (err instanceof ApiError && err.status === 401) {
          logout();
          return;
        }
        setStats(null);
        setStatsError(
          err instanceof Error && err.message
            ? err.message
            : "Не удалось загрузить статистику.",
        );
      } finally {
        if (active && !controller.signal.aborted) {
          setStatsLoading(false);
        }
      }
    };
    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [token, logout, statsPeriod, statsReloadKey]);

  const toggleExpanded = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const pages = totalPages(total, HISTORY_PAGE_SIZE);
  const currentPage = pageForSkip(skip, HISTORY_PAGE_SIZE);
  const hasPrev = canGoPrev(skip) && !loading;
  const hasNext = canGoNext(skip, HISTORY_PAGE_SIZE, total, items.length) && !loading;
  const muscles = muscleBreakdown(stats?.by_muscle);

  return (
    <div className="container history-view" data-testid="history-page">
      <header className="page-header">
        <p className="eyebrow">Дневник тренировок</p>
        <h1 className="page-title">История тренировок</h1>
        <p className="page-subtitle">
          Просматривайте сохранённые планы, оценки упражнений и пропуски. Статистика помогает
          понять, какие группы мышц вы прорабатываете чаще.
        </p>
      </header>

      <section
        className="history-stats-section"
        aria-labelledby="history-stats-title"
        aria-busy={statsLoading}
        data-testid="history-stats-section"
      >
        <div className="section-header">
          <h2 id="history-stats-title" className="section-title">
            Статистика за период
          </h2>
          <div className="field field--inline">
            <label className="field__label" htmlFor="history-period">
              Период
            </label>
            <select
              id="history-period"
              className="input select select--auto"
              value={statsPeriod}
              onChange={(event) => {
                setStatsPeriod(Number(event.target.value));
                setSkip(0);
              }}
              data-testid="history-period-select"
            >
              {STATS_PERIODS.map((days) => (
                <option key={days} value={days}>
                  {periodLabel(days)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {statsLoading ? (
          <div className="loading-block loading-block--compact" role="status" data-testid="history-stats-loading">
            <span className="spinner" aria-hidden="true" />
            <span>Считаем статистику…</span>
          </div>
        ) : statsError ? (
          <div className="alert alert--error" role="alert" data-testid="history-stats-error">
            <AlertTriangle size={18} aria-hidden="true" />
            <div className="alert__body">
              <span>{statsError}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setStatsReloadKey((key) => key + 1)}
                data-testid="history-stats-retry"
              >
                <RotateCcw size={16} aria-hidden="true" />
                <span>Повторить</span>
              </button>
            </div>
          </div>
        ) : stats ? (
          <>
            <div className="stat-grid" data-testid="history-stats">
              <article className="stat-card" data-testid="history-stat-workouts">
                <span className="stat-card__icon" aria-hidden="true">
                  <CalendarClock size={22} />
                </span>
                <span className="stat-card__value">{stats.total_workouts}</span>
                <span className="stat-card__label">Тренировок</span>
              </article>
              <article className="stat-card" data-testid="history-stat-minutes">
                <span className="stat-card__icon" aria-hidden="true">
                  <Clock size={22} />
                </span>
                <span className="stat-card__value">{formatMinutes(stats.total_minutes)}</span>
                <span className="stat-card__label">Общее время</span>
              </article>
              <article className="stat-card" data-testid="history-stat-avg-rating">
                <span className="stat-card__icon" aria-hidden="true">
                  <Star size={22} />
                </span>
                <span className="stat-card__value">{formatAverageRating(stats.avg_rating)}</span>
                <span className="stat-card__label">Средняя оценка</span>
              </article>
              <article className="stat-card" data-testid="history-stat-skipped">
                <span className="stat-card__icon" aria-hidden="true">
                  <XCircle size={22} />
                </span>
                <span className="stat-card__value">{stats.skipped_count ?? 0}</span>
                <span className="stat-card__label">Пропущено</span>
              </article>
              <article className="stat-card" data-testid="history-stat-replaced">
                <span className="stat-card__icon" aria-hidden="true">
                  <Sparkles size={22} />
                </span>
                <span className="stat-card__value">{stats.replaced_count ?? 0}</span>
                <span className="stat-card__label">Заменено</span>
              </article>
              <article className="stat-card" data-testid="history-stat-feedback">
                <span className="stat-card__icon" aria-hidden="true">
                  <Dumbbell size={22} />
                </span>
                <span className="stat-card__value">{stats.feedback_count ?? 0}</span>
                <span className="stat-card__label">Оценок сохранено</span>
              </article>
            </div>

            <div className="card history-muscles" data-testid="history-muscles">
              <h3 className="card__title">Мышцы за период</h3>
              {muscles.length > 0 ? (
                <ul className="muscle-list">
                  {muscles.map(([muscle, count]) => (
                    <li key={muscle} className="muscle-list__item">
                      <span>{labelFor(MUSCLE_LABELS, muscle)}</span>
                      <span className="badge badge--primary">{count}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">За выбранный период данных по мышцам пока нет.</p>
              )}
            </div>
          </>
        ) : null}
      </section>

      <section className="history-list-section" aria-labelledby="history-list-title" aria-busy={loading}>
        <div className="section-header">
          <h2 id="history-list-title" className="section-title">
            Тренировки
          </h2>
          <span className="muted" role="status" aria-live="polite" data-testid="history-total">
            {loading ? "Загрузка…" : `Всего: ${total ?? items.length}`}
          </span>
        </div>

        {loading ? (
          <div className="loading-block" role="status" data-testid="history-loading">
            <span className="spinner" aria-hidden="true" />
            <span>Загружаем историю тренировок…</span>
          </div>
        ) : error ? (
          <div className="state-card state-card--error" role="alert" data-testid="history-error">
            <AlertTriangle size={32} aria-hidden="true" />
            <h2>Не удалось загрузить историю</h2>
            <p>{error}</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setReloadKey((key) => key + 1)}
              data-testid="history-retry"
            >
              <RotateCcw size={18} aria-hidden="true" />
              <span>Повторить загрузку</span>
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="state-card" data-testid="history-empty">
            <History size={32} aria-hidden="true" />
            <h2>История пока пуста</h2>
            <p>Сгенерируйте первую тренировку — она автоматически сохранится здесь.</p>
            <Link prefetch={false} href="/generator" className="btn btn-primary" data-testid="history-empty-generator-link">
              <Sparkles size={18} aria-hidden="true" />
              <span>Создать программу</span>
            </Link>
          </div>
        ) : (
          <>
            <ul className="history-list" data-testid="history-list">
              {items.map((entry) => {
                const isExpanded = expanded.has(entry.id);
                const detailsId = `history-details-${entry.id}`;
                const entryStats = getHistoryEntryStats(entry);
                return (
                  <li key={entry.id}>
                    <article
                      className="card history-card"
                      data-testid="history-card"
                      data-workout-id={entry.id}
                    >
                      <div className="history-card__header">
                        <div>
                          <p className="history-card__date">
                            <CalendarClock size={16} aria-hidden="true" />
                            <span>{formatDateTime(entry.date)}</span>
                          </p>
                          <h3 className="history-card__title">Тренировка #{entry.id}</h3>
                        </div>
                        <div className="history-card__actions">
                          <Link prefetch={false}
                            href={`/workout/${entry.id}`}
                            className="btn btn-primary btn-sm"
                            data-testid={`history-open-${entry.id}`}
                          >
                            <Dumbbell size={16} aria-hidden="true" />
                            <span>Открыть</span>
                          </Link>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            aria-expanded={isExpanded}
                            aria-controls={detailsId}
                            onClick={() => toggleExpanded(entry.id)}
                            data-testid={`history-toggle-${entry.id}`}
                          >
                            {isExpanded ? (
                              <ChevronUp size={16} aria-hidden="true" />
                            ) : (
                              <ChevronDown size={16} aria-hidden="true" />
                            )}
                            <span>{isExpanded ? "Скрыть" : "Подробнее"}</span>
                          </button>
                        </div>
                      </div>

                      <div className="history-card__badges">
                        <span className="badge badge--neutral">
                          <Clock size={12} aria-hidden="true" />
                          {formatMinutes(entry.duration)}
                        </span>
                        {entry.level ? (
                          <span className="badge badge--primary">
                            {LEVEL_LABELS[entry.level as keyof typeof LEVEL_LABELS] ?? entry.level}
                          </span>
                        ) : null}
                        <span className="badge badge--neutral">
                          <Dumbbell size={12} aria-hidden="true" />
                          {entry.exercises_count} упр.
                        </span>
                        {entryStats.rated > 0 ? (
                          <span className="badge badge--success">
                            <CheckCircle2 size={12} aria-hidden="true" />
                            Оценено: {entryStats.rated}
                          </span>
                        ) : null}
                        {entryStats.skipped > 0 ? (
                          <span className="badge badge--danger">
                            <XCircle size={12} aria-hidden="true" />
                            Пропущено: {entryStats.skipped}
                          </span>
                        ) : null}
                      </div>

                      {entry.muscles && entry.muscles.length > 0 ? (
                        <p className="history-card__muscles">
                          {entry.muscles.map((muscle) => labelFor(MUSCLE_LABELS, muscle)).join(" · ")}
                        </p>
                      ) : null}

                      {isExpanded ? (
                        <div
                          className="history-card__details"
                          id={detailsId}
                          data-testid={`history-details-${entry.id}`}
                        >
                          <h4 className="history-card__subtitle">Упражнения плана</h4>
                          {entry.exercises.length > 0 ? (
                            <ul className="history-exercises">
                              {entry.exercises.map((exercise) => {
                                const isSkipped =
                                  exercise.skipped || exercise.rating === -1;
                                return (
                                  <li
                                    key={exercise.workout_item_id}
                                    className="history-exercise"
                                    data-testid={`history-exercise-${entry.id}-${exercise.workout_item_id}`}
                                  >
                                    <span className="history-exercise__title">
                                      {exercise.title}
                                    </span>
                                    <span
                                      className={`badge ${
                                        isSkipped
                                          ? "badge--danger"
                                          : exercise.rating !== null
                                            ? "badge--success"
                                            : "badge--neutral"
                                      }`}
                                    >
                                      {isSkipped ? (
                                        <XCircle size={12} aria-hidden="true" />
                                      ) : exercise.rating !== null ? (
                                        <Star size={12} aria-hidden="true" />
                                      ) : null}
                                      {describeHistoryExercise(exercise)}
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          ) : (
                            <p className="muted">В этой тренировке нет упражнений.</p>
                          )}
                        </div>
                      ) : null}
                    </article>
                  </li>
                );
              })}
            </ul>

            <nav className="pagination" aria-label="Постраничная навигация истории">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSkip((value) => Math.max(0, value - HISTORY_PAGE_SIZE))}
                disabled={!hasPrev}
                data-testid="history-prev"
              >
                <ChevronLeft size={18} aria-hidden="true" />
                <span>Назад</span>
              </button>
              <span className="pagination__label" aria-live="polite" data-testid="history-pagination-page">
                {currentPage}
                {pages !== null ? ` / ${pages}` : ""}
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSkip((value) => value + HISTORY_PAGE_SIZE)}
                disabled={!hasNext}
                data-testid="history-next"
              >
                <span>Вперёд</span>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </nav>
          </>
        )}
      </section>
    </div>
  );
}
