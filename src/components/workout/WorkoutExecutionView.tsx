"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Dumbbell,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Star,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { SafetyPanel } from "@/components/SafetyPanel";
import { ApiError, api } from "@/lib/api/client";
import type { WorkoutDetails } from "@/lib/api/types";
import { parsePositiveId } from "@/lib/admin";
import { formatDateTime, formatMinutes } from "@/lib/format";
import {
  EQUIPMENT_LABELS,
  EXERCISE_TYPE_LABELS,
  LEVEL_LABELS,
  MUSCLE_LABELS,
  labelFor,
} from "@/lib/labels";
import {
  DEFAULT_REST_SECONDS,
  RATING_CHOICES,
  SKIP_RATING,
  applyFeedbackResult,
  applyReplacementResult,
  buildFeedbackPayload,
  extractWorkoutSummary,
  formatTimer,
  isItemCompleted,
  parseFeedbackRating,
  sortWorkoutItems,
  tickTimer,
  type WorkoutDetailItem,
} from "@/lib/workouts";

interface WorkoutExecutionViewProps {
  workoutId: string;
}

export function WorkoutExecutionView({ workoutId }: WorkoutExecutionViewProps) {
  const { token, logout } = useAuth();
  const router = useRouter();
  const numericId = parsePositiveId(workoutId);

  const [workout, setWorkout] = useState<WorkoutDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const [restSeconds, setRestSeconds] = useState(DEFAULT_REST_SECONDS);
  const [timerRunning, setTimerRunning] = useState(false);

  const [ratingDraft, setRatingDraft] = useState("");
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);
  const [replaceBusy, setReplaceBusy] = useState(false);
  const [replaceError, setReplaceError] = useState<string | null>(null);
  const [replaceSuccess, setReplaceSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (numericId === null) {
      return;
    }
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await api.getWorkout(numericId, token ?? "", controller.signal);
        if (controller.signal.aborted) {
          return;
        }
        setWorkout(data);
        const sorted = sortWorkoutItems(data.items ?? []);
        const firstUnfinished = sorted.findIndex((item) => !isItemCompleted(item));
        const targetIndex = firstUnfinished >= 0 ? firstUnfinished : 0;
        setActiveIndex(targetIndex);
        const targetRating = sorted[targetIndex]?.rating ?? null;
        setRatingDraft(targetRating !== null && targetRating >= 1 ? String(targetRating) : "");
        setFeedbackError(null);
        setFeedbackSuccess(null);
        setReplaceError(null);
        setReplaceSuccess(null);
      } catch (err: unknown) {
        if (
          controller.signal.aborted ||
          (err instanceof Error && err.name === "AbortError")
        ) {
          return;
        }
        if (err instanceof ApiError && err.status === 401) {
          logout();
          return;
        }
        setWorkout(null);
        setError(
          err instanceof Error && err.message
            ? err.message
            : "Не удалось загрузить тренировку. Попробуйте ещё раз.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };
    void load();
    return () => controller.abort();
  }, [numericId, token, logout, reloadKey]);

  const isTimerRunning = timerRunning && restSeconds > 0;

  useEffect(() => {
    if (!isTimerRunning) {
      return;
    }
    const timeout = window.setTimeout(() => {
      setRestSeconds((value) => tickTimer(value));
    }, 1000);
    return () => window.clearTimeout(timeout);
  }, [isTimerRunning, restSeconds]);

  const items = useMemo<WorkoutDetailItem[]>(
    () => (workout ? sortWorkoutItems(workout.items ?? []) : []),
    [workout],
  );
  const safeIndex = Math.min(activeIndex, Math.max(0, items.length - 1));
  const activeItem = items[safeIndex] ?? null;

  const summary = useMemo(() => extractWorkoutSummary(workout?.plan_data), [workout]);
  const completedCount = items.filter((item) => isItemCompleted(item)).length;

  const updateItem = useCallback((updated: WorkoutDetailItem) => {
    setWorkout((prev) =>
      prev
        ? {
            ...prev,
            items: prev.items.map((item) =>
              item.workout_item_id === updated.workout_item_id ? updated : item,
            ),
          }
        : prev,
    );
  }, []);

  const selectSlot = (index: number) => {
    const bounded = Math.min(Math.max(index, 0), Math.max(0, items.length - 1));
    setActiveIndex(bounded);
    const nextItem = items[bounded];
    setRatingDraft(
      nextItem && nextItem.rating !== null && nextItem.rating >= 1
        ? String(nextItem.rating)
        : "",
    );
    setFeedbackError(null);
    setFeedbackSuccess(null);
    setReplaceError(null);
    setReplaceSuccess(null);
  };

  const startTimer = () => {
    if (restSeconds === 0) {
      setRestSeconds(DEFAULT_REST_SECONDS);
    }
    setTimerRunning(true);
  };

  const pauseTimer = () => setTimerRunning(false);

  const resetTimer = () => {
    setTimerRunning(false);
    setRestSeconds(DEFAULT_REST_SECONDS);
  };

  const submitFeedback = async (rating: number) => {
    if (!activeItem || !token) {
      return;
    }
    setFeedbackBusy(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      const payload = buildFeedbackPayload(activeItem.workout_item_id, rating);
      const result = await api.submitFeedback(payload, token);
      updateItem(applyFeedbackResult(activeItem, result));
      setRatingDraft(result.rating >= 1 ? String(result.rating) : "");
      setFeedbackSuccess(
        result.rating === SKIP_RATING
          ? "Упражнение отмечено как пропущенное (rating = −1)."
          : result.message || `Оценка ${result.rating} / 10 сохранена.`,
      );
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        return;
      }
      setFeedbackError(
        err instanceof Error && err.message
          ? err.message
          : "Не удалось сохранить оценку. Попробуйте ещё раз.",
      );
    } finally {
      setFeedbackBusy(false);
    }
  };

  const handleRatingSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const rating = parseFeedbackRating(ratingDraft);
    if (rating === null || rating === SKIP_RATING) {
      setFeedbackError("Выберите оценку от 1 до 10.");
      return;
    }
    void submitFeedback(rating);
  };

  const handleSkip = () => {
    void submitFeedback(SKIP_RATING);
  };

  const handleReplace = async () => {
    if (!activeItem || !token) {
      return;
    }
    setReplaceBusy(true);
    setReplaceError(null);
    setReplaceSuccess(null);
    try {
      const response = await api.replaceWorkoutItem(activeItem.workout_item_id, {}, token);
      updateItem(applyReplacementResult(activeItem, response));
      setRatingDraft("");
      setReplaceSuccess(
        `${response.message}. Новое упражнение: «${response.exercise.title}».`,
      );
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        return;
      }
      if (err instanceof ApiError && err.status === 409) {
        setReplaceError(
          typeof err.detail === "string" && err.detail.trim()
            ? err.detail
            : "Нет безопасной альтернативы для замены упражнения.",
        );
        return;
      }
      setReplaceError(
        err instanceof Error && err.message
          ? err.message
          : "Не удалось подобрать замену. Попробуйте ещё раз.",
      );
    } finally {
      setReplaceBusy(false);
    }
  };

  const goPrev = () => selectSlot(safeIndex - 1);
  const goNext = () => selectSlot(safeIndex + 1);

  if (numericId === null) {
    return (
      <div className="container" data-testid="workout-page">
        <div className="state-card state-card--error" role="alert" data-testid="workout-invalid-id">
          <AlertTriangle size={32} aria-hidden="true" />
          <h1>Некорректная ссылка на тренировку</h1>
          <p>Идентификатор тренировки должен быть положительным целым числом.</p>
          <Link href="/history" className="btn btn-primary">
            Перейти в историю
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="container" data-testid="workout-page">
        <div className="loading-block" role="status" data-testid="workout-loading">
          <span className="spinner" aria-hidden="true" />
          <span>Загружаем тренировку #{numericId}…</span>
        </div>
      </div>
    );
  }

  if (error || !workout) {
    return (
      <div className="container" data-testid="workout-page">
        <div className="state-card state-card--error" role="alert" data-testid="workout-error">
          <AlertTriangle size={32} aria-hidden="true" />
          <h1>Не удалось открыть тренировку</h1>
          <p>{error ?? "Тренировка не найдена."}</p>
          <div className="inline-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setReloadKey((key) => key + 1)}
              data-testid="workout-retry"
            >
              <RotateCcw size={18} aria-hidden="true" />
              <span>Повторить загрузку</span>
            </button>
            <Link href="/history" className="btn btn-secondary" data-testid="workout-error-history-link">
              В историю
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container workout-view" data-testid="workout-page">
      <header className="page-header workout-header">
        <div>
          <Link href="/history" className="back-link" data-testid="workout-back-link">
            <ArrowLeft size={18} aria-hidden="true" />
            <span>К истории тренировок</span>
          </Link>
          <p className="eyebrow">Выполнение тренировки</p>
          <h1 className="page-title">Тренировка #{workout.id}</h1>
          <p className="page-subtitle">
            {formatDateTime(workout.date)}
            {summary.duration !== null ? ` · ${formatMinutes(summary.duration)}` : ""}
            {summary.level ? ` · ${LEVEL_LABELS[summary.level as keyof typeof LEVEL_LABELS] ?? summary.level}` : ""}
            {summary.muscles.length > 0
              ? ` · ${summary.muscles.map((muscle) => labelFor(MUSCLE_LABELS, muscle)).join(", ")}`
              : ""}
          </p>
        </div>
      </header>

      <SafetyPanel safety={workout.safety} testIdPrefix="workout-safety" compact />

      {items.length === 0 ? (
        <div className="state-card" data-testid="workout-empty">
          <Dumbbell size={32} aria-hidden="true" />
          <h2>В тренировке нет упражнений</h2>
          <p>Сгенерируйте новый план в генераторе или вернитесь в историю.</p>
          <Link href="/generator" className="btn btn-primary">
            К генератору
          </Link>
        </div>
      ) : (
        <div className="workout-layout">
          <div className="workout-main">
            <nav className="slot-nav" aria-label="Слоты тренировки">
              <ol className="slot-list">
                {items.map((item, index) => {
                  const isActive = index === safeIndex;
                  const completed = isItemCompleted(item);
                  return (
                    <li key={item.workout_item_id}>
                      <button
                        type="button"
                        className={`slot-chip${isActive ? " slot-chip--active" : ""}${
                          item.is_skipped ? " slot-chip--skipped" : ""
                        }${item.rating !== null && !item.is_skipped ? " slot-chip--rated" : ""}`}
                        onClick={() => selectSlot(index)}
                        aria-current={isActive ? "step" : undefined}
                        aria-label={`Слот ${index + 1} из ${items.length}: ${item.exercise.title}${
                          completed ? " (обработан)" : ""
                        }`}
                        data-testid={`workout-slot-${index + 1}`}
                        data-workout-item-id={item.workout_item_id}
                      >
                        {completed ? (
                          <CheckCircle2 size={16} aria-hidden="true" />
                        ) : (
                          <Circle size={16} aria-hidden="true" />
                        )}
                        <span className="slot-chip__number">{index + 1}</span>
                        <span className="slot-chip__title">{item.exercise.title}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>

            {activeItem ? (
              <article
                className="card workout-exercise"
                aria-label={`Упражнение ${safeIndex + 1} из ${items.length}`}
                data-testid="workout-active-exercise"
                data-workout-item-id={activeItem.workout_item_id}
              >
                <div className="workout-exercise__top">
                  <span className="badge badge--primary">{activeItem.slot_type}</span>
                  {activeItem.exercise.is_compound === 1 ? (
                    <span className="badge badge--neutral">Базовое</span>
                  ) : (
                    <span className="badge badge--neutral">Изолирующее</span>
                  )}
                  <span
                    className={`badge ${
                      activeItem.is_skipped
                        ? "badge--danger"
                        : activeItem.rating !== null
                          ? "badge--success"
                          : "badge--neutral"
                    }`}
                    data-testid="workout-item-status"
                  >
                    {activeItem.is_skipped
                      ? "Пропущено"
                      : activeItem.rating !== null
                        ? `Оценка ${activeItem.rating} / 10`
                        : "Не оценено"}
                  </span>
                </div>

                <h2 className="workout-exercise__title" data-testid="workout-exercise-title">
                  {activeItem.exercise.title}
                </h2>
                <p className="workout-exercise__meta">
                  <span>{labelFor(MUSCLE_LABELS, activeItem.exercise.body_part)}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{labelFor(EQUIPMENT_LABELS, activeItem.exercise.equipment)}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{LEVEL_LABELS[activeItem.exercise.level] ?? activeItem.exercise.level}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{labelFor(EXERCISE_TYPE_LABELS, activeItem.exercise.type)}</span>
                </p>
                <p className="workout-exercise__desc">
                  {activeItem.exercise.desc?.trim() || "Описание техники выполнения не указано."}
                </p>

                <div className="xai-box" data-testid="workout-xai">
                  <div className="xai-box__header">
                    <Bot size={18} aria-hidden="true" />
                    <h3 className="xai-box__title">Почему рекомендовано?</h3>
                  </div>
                  <p className="xai-box__text">{activeItem.xai}</p>
                  {activeItem.exercise.equipment ? (
                    <p className="xai-box__meta">
                      <ShieldCheck size={14} aria-hidden="true" />
                      <span>Проверено SafetyFilter · элемент #{activeItem.workout_item_id}</span>
                    </p>
                  ) : null}
                </div>

                {feedbackError ? (
                  <div className="alert alert--error" role="alert" data-testid="workout-feedback-error">
                    <AlertTriangle size={18} aria-hidden="true" />
                    <span>{feedbackError}</span>
                  </div>
                ) : null}
                {feedbackSuccess ? (
                  <div className="alert alert--success" role="status" data-testid="workout-feedback-success">
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <span>{feedbackSuccess}</span>
                  </div>
                ) : null}
                {replaceError ? (
                  <div className="alert alert--error" role="alert" data-testid="workout-replace-error">
                    <AlertTriangle size={18} aria-hidden="true" />
                    <span>{replaceError}</span>
                  </div>
                ) : null}
                {replaceSuccess ? (
                  <div className="alert alert--success" role="status" data-testid="workout-replace-success">
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <span>{replaceSuccess}</span>
                  </div>
                ) : null}

                <div className="workout-actions">
                  <form className="rating-form" onSubmit={handleRatingSubmit} noValidate>
                    <div className="field">
                      <label className="field__label" htmlFor="workout-rating-select">
                        Оценка упражнения (1–10)
                      </label>
                      <select
                        id="workout-rating-select"
                        className="input select"
                        value={ratingDraft}
                        onChange={(event) => {
                          setRatingDraft(event.target.value);
                          setFeedbackError(null);
                        }}
                        disabled={feedbackBusy}
                        data-testid="workout-rating-select"
                      >
                        <option value="">Выберите оценку</option>
                        {RATING_CHOICES.map((value) => (
                          <option key={value} value={value}>
                            {value} / 10
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={feedbackBusy || ratingDraft === ""}
                      data-testid="workout-rating-submit"
                    >
                      <Star size={18} aria-hidden="true" />
                      <span>{feedbackBusy ? "Сохраняем…" : "Сохранить оценку"}</span>
                    </button>
                  </form>

                  <div className="workout-actions__secondary">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={handleReplace}
                      disabled={replaceBusy || feedbackBusy}
                      data-testid="workout-replace"
                    >
                      <RefreshCw size={18} aria-hidden="true" />
                      <span>{replaceBusy ? "Подбираем аналог…" : "Заменить на аналог"}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-soft"
                      onClick={handleSkip}
                      disabled={feedbackBusy || replaceBusy}
                      data-testid="workout-skip"
                    >
                      <AlertTriangle size={18} aria-hidden="true" />
                      <span>Пропустить (rating −1)</span>
                    </button>
                  </div>
                </div>

                <div className="slot-nav-buttons">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={goPrev}
                    disabled={safeIndex === 0}
                    data-testid="workout-prev-slot"
                  >
                    <ChevronLeft size={18} aria-hidden="true" />
                    <span>Предыдущий слот</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={goNext}
                    disabled={safeIndex >= items.length - 1}
                    data-testid="workout-next-slot"
                  >
                    <span>Следующий слот</span>
                    <ChevronRight size={18} aria-hidden="true" />
                  </button>
                </div>
              </article>
            ) : null}
          </div>

          <aside className="workout-side" aria-label="Таймер отдыха и завершение тренировки">
            <section className="card timer-card" aria-labelledby="timer-title" data-testid="workout-timer">
              <h2 id="timer-title" className="card__title">
                <Clock size={20} aria-hidden="true" />
                Отдых между подходами
              </h2>
              <p
                className="timer-display"
                role="timer"
                aria-live="off"
                data-testid="workout-timer-display"
              >
                {formatTimer(restSeconds)}
              </p>
              <p className="field-hint" data-testid="workout-timer-status">
                {isTimerRunning
                  ? "Таймер идёт"
                  : restSeconds === 0
                    ? "Отдых завершён — можно продолжать"
                    : "Таймер на паузе"}
              </p>
              <div className="timer-controls">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={startTimer}
                  disabled={isTimerRunning}
                  data-testid="workout-timer-start"
                >
                  <Play size={18} aria-hidden="true" />
                  <span>Старт</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={pauseTimer}
                  disabled={!isTimerRunning}
                  data-testid="workout-timer-pause"
                >
                  <Pause size={18} aria-hidden="true" />
                  <span>Пауза</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={resetTimer}
                  data-testid="workout-timer-reset"
                >
                  <RotateCcw size={18} aria-hidden="true" />
                  <span>Сброс</span>
                </button>
              </div>
            </section>

            <section className="card" aria-labelledby="workout-progress-title">
              <h2 id="workout-progress-title" className="card__title">
                <CheckCircle2 size={20} aria-hidden="true" />
                Прогресс тренировки
              </h2>
              <p className="workout-progress__text" data-testid="workout-progress-text">
                Обработано {completedCount} из {items.length} · слот {safeIndex + 1} из {items.length}
              </p>
              <div
                className="progress-bar"
                role="progressbar"
                aria-label="Прогресс тренировки"
                aria-valuemin={0}
                aria-valuemax={items.length}
                aria-valuenow={completedCount}
              >
                <span
                  className="progress-bar__fill"
                  style={{ width: `${items.length > 0 ? (completedCount / items.length) * 100 : 0}%` }}
                />
              </div>
              <p className="field-hint">
                Оценка сохраняется сразу, замена подбирает безопасный аналог для той же мышцы и
                слота.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-block btn-lg"
                onClick={() => router.push("/history")}
                data-testid="workout-complete"
              >
                <CheckCircle2 size={20} aria-hidden="true" />
                <span>Завершить тренировку</span>
              </button>
              <Link
                href="/history"
                className="btn btn-secondary btn-block"
                data-testid="workout-history-link"
              >
                <ArrowLeft size={18} aria-hidden="true" />
                <span>Перейти в историю</span>
              </Link>
            </section>

            <section className="alert alert--warning" role="note">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>
                При острой боли, головокружении или недомогании прекратите упражнение и
                обратитесь к врачу.
              </span>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
