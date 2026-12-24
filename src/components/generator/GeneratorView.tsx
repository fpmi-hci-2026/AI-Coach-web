"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  AlertTriangle,
  Bot,
  CalendarClock,
  CheckCircle2,
  Dumbbell,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { SafetyPanel } from "@/components/SafetyPanel";
import { ApiError, api } from "@/lib/api/client";
import type {
  FormDataResponse,
  UserLevel,
  WorkoutExercise,
  WorkoutResponse,
} from "@/lib/api/types";
import {
  MAX_TARGET_MUSCLES,
  buildGeneratorPayload,
  createEmptyGeneratorForm,
  hasGeneratorErrors,
  readLastWorkoutId,
  saveLastWorkoutId,
  validateGeneratorForm,
  type EquipmentMode,
  type GeneratorErrors,
  type GeneratorFormValues,
  type InjuriesMode,
} from "@/lib/generator";
import {
  EQUIPMENT_LABELS,
  EXERCISE_TYPE_LABELS,
  LEVEL_LABELS,
  MUSCLE_LABELS,
  labelFor,
} from "@/lib/labels";
import { toggleInList } from "@/lib/selection";

function subscribeLastWorkout(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

function getServerLastWorkoutId(): number | null {
  return null;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, "-")
    .replace(/^-+|-+$/g, "");
}

function ExercisePlanCard({
  exercise,
  testIdPrefix,
  onOpenXai,
}: {
  exercise: WorkoutExercise;
  testIdPrefix: string;
  onOpenXai: (exercise: WorkoutExercise) => void;
}) {
  return (
    <article
      className="plan-item"
      data-testid={`${testIdPrefix}-item-${exercise.workout_item_id}`}
    >
      <div className="plan-item__top">
        <span className="badge badge--primary">{exercise.slot_type}</span>
        {exercise.safety_verified ? (
          <span className="badge badge--success">
            <ShieldCheck size={12} aria-hidden="true" />
            Безопасно ✓
          </span>
        ) : null}
      </div>
      <h4 className="plan-item__title">{exercise.title}</h4>
      <p className="plan-item__meta">
        <span>{labelFor(MUSCLE_LABELS, exercise.body_part)}</span>
        <span aria-hidden="true"> · </span>
        <span>{labelFor(EQUIPMENT_LABELS, exercise.equipment)}</span>
        <span aria-hidden="true"> · </span>
        <span>{LEVEL_LABELS[exercise.level] ?? exercise.level}</span>
        <span aria-hidden="true"> · </span>
        <span>{labelFor(EXERCISE_TYPE_LABELS, exercise.type)}</span>
      </p>
      <p className="plan-item__desc">
        {exercise.desc?.trim() || "Описание техники выполнения не указано."}
      </p>
      <div className="plan-item__footer">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onOpenXai(exercise)}
          aria-label={`Почему рекомендовано: ${exercise.title}`}
          data-testid={`${testIdPrefix}-xai-${exercise.workout_item_id}`}
        >
          <Bot size={16} aria-hidden="true" />
          <span>Почему рекомендовано?</span>
        </button>
        <span className="plan-item__id">Элемент #{exercise.workout_item_id}</span>
      </div>
    </article>
  );
}

export function GeneratorView() {
  const { user, token, logout } = useAuth();

  const [form, setForm] = useState<GeneratorFormValues>(() =>
    createEmptyGeneratorForm(user?.level ?? null),
  );
  const [errors, setErrors] = useState<GeneratorErrors>({});
  const [meta, setMeta] = useState<FormDataResponse | null>(null);
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [metaReload, setMetaReload] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [result, setResult] = useState<WorkoutResponse | null>(null);
  const [xaiExercise, setXaiExercise] = useState<WorkoutExercise | null>(null);
  const lastWorkoutId = useSyncExternalStore(
    subscribeLastWorkout,
    readLastWorkoutId,
    getServerLastWorkoutId,
  );
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const lastXaiTriggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setMetaLoading(true);
      setMetaError(null);
      try {
        const data = await api.getFormData(controller.signal);
        if (!controller.signal.aborted) {
          setMeta(data);
        }
      } catch (error: unknown) {
        if (
          controller.signal.aborted ||
          (error instanceof Error && error.name === "AbortError")
        ) {
          return;
        }
        setMeta(null);
        setMetaError(
          error instanceof Error && error.message
            ? error.message
            : "Не удалось загрузить справочники анкеты.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setMetaLoading(false);
        }
      }
    };
    void load();
    return () => controller.abort();
  }, [metaReload]);

  const closeXai = useCallback(() => {
    setXaiExercise(null);
    lastXaiTriggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!xaiExercise) {
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // Закрытие с клавиатуры должно возвращать фокус на кнопку-источник, как и клик.
        closeXai();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [xaiExercise, closeXai]);

  const updateForm = useCallback(
    <K extends keyof GeneratorFormValues,>(key: K, value: GeneratorFormValues[K]) => {
      setForm((prev) => ({ ...prev, [key]: value }));
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    },
    [],
  );

  const toggleMuscle = (muscle: string) => {
    setForm((prev) => ({
      ...prev,
      target_muscles: toggleInList(prev.target_muscles, muscle, MAX_TARGET_MUSCLES),
    }));
    setErrors((prev) => ({ ...prev, target_muscles: undefined }));
  };

  const changeEquipmentMode = (mode: EquipmentMode) => {
    setForm((prev) => {
      let equipment = prev.equipment;
      if (mode === "custom" && prev.equipmentMode !== "custom" && equipment.length === 0) {
        equipment = user?.equipment?.length ? [...user.equipment] : ["Body Only"];
      }
      return { ...prev, equipmentMode: mode, equipment };
    });
    setErrors((prev) => ({ ...prev, equipment: undefined }));
  };

  const changeInjuriesMode = (mode: InjuriesMode) => {
    setForm((prev) => {
      let injuries = prev.injuries;
      if (mode === "custom" && prev.injuriesMode !== "custom" && injuries.length === 0) {
        injuries = user?.injuries?.length ? [...user.injuries] : [];
      }
      return { ...prev, injuriesMode: mode, injuries };
    });
    setErrors((prev) => ({ ...prev, injuries: undefined }));
  };

  const handleReset = () => {
    setForm(createEmptyGeneratorForm(user?.level ?? null));
    setErrors({});
    setGenerateError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateGeneratorForm(form, {
      muscles: meta?.muscles,
      equipment: meta?.equipment,
      injuries: meta?.injuries,
      levels: meta?.levels as UserLevel[] | undefined,
    });
    setErrors(validation);
    if (hasGeneratorErrors(validation)) {
      return;
    }
    if (!token) {
      return;
    }
    setSubmitting(true);
    setGenerateError(null);
    try {
      const payload = buildGeneratorPayload(form);
      const response = await api.generateWorkout(payload, token);
      setResult(response);
      saveLastWorkoutId(response.workout_id);
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        logout();
        return;
      }
      setGenerateError(
        error instanceof Error && error.message
          ? error.message
          : "Не удалось сгенерировать план. Попробуйте ещё раз.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const equipmentOptions = meta?.equipment ?? [];
  const injuryOptions = meta?.injuries ?? [];
  const muscleOptions = meta?.muscles ?? [];
  const levelOptions = (meta?.levels as UserLevel[] | undefined) ?? [
    "Beginner",
    "Intermediate",
    "Expert",
  ];
  const isInitialLoading = metaLoading && !meta;

  return (
    <div className="container generator" data-testid="generator-page">
      <header className="page-header">
        <p className="eyebrow">Персональная программа</p>
        <h1 className="page-title">Генератор тренировки</h1>
        <p className="page-subtitle">
          Заполните анкету: алгоритм исключит противопоказанные упражнения, подберёт нагрузку под
          инвентарь и объяснит каждую рекомендацию.
        </p>
      </header>

      <div className="generator-layout">
        <form
          className={`card generator-form${isInitialLoading ? " generator-form--loading" : ""}`}
          onSubmit={handleSubmit}
          noValidate
          aria-label="Анкета генерации тренировки"
          data-testid="generator-form"
        >
          {isInitialLoading ? (
            <div className="loading-block" role="status" data-testid="generator-meta-loading">
              <span className="spinner" aria-hidden="true" />
              <span>Загружаем справочники…</span>
            </div>
          ) : (
            <>
          {generateError ? (
            <div className="alert alert--error" role="alert" data-testid="generator-error">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>{generateError}</span>
            </div>
          ) : null}

          {metaError ? (
            <div className="alert alert--error" role="alert" data-testid="generator-meta-error">
              <AlertTriangle size={18} aria-hidden="true" />
              <div className="alert__body">
                <span>Справочники недоступны: {metaError}</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setMetaReload((value) => value + 1)}
                  data-testid="generator-meta-retry"
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  <span>Повторить</span>
                </button>
              </div>
            </div>
          ) : null}

          <fieldset className="form-fieldset" aria-describedby="generator-muscles-hint">
            <legend className="form-fieldset__legend">
              Целевые мышцы <span className="required-mark">*</span>
            </legend>
            <p className="field-hint" id="generator-muscles-hint">
              Выберите от 1 до {MAX_TARGET_MUSCLES} групп мышц. Уже выбрано:{" "}
              <strong data-testid="generator-muscles-count">{form.target_muscles.length}</strong>
            </p>
            <div className="chip-group" role="group" aria-label="Целевые мышцы">
              {muscleOptions.map((muscle) => {
                const selected = form.target_muscles.includes(muscle);
                return (
                  <button
                    key={muscle}
                    type="button"
                    className={`chip chip--muscle${selected ? " chip--selected" : ""}`}
                    aria-pressed={selected}
                    onClick={() => toggleMuscle(muscle)}
                    data-testid={`generator-muscle-${slugify(muscle)}`}
                  >
                    {selected ? <CheckCircle2 size={16} aria-hidden="true" /> : null}
                    <span>{labelFor(MUSCLE_LABELS, muscle)}</span>
                  </button>
                );
              })}
            </div>
            {errors.target_muscles ? (
              <p className="field-error" role="alert" data-testid="generator-muscles-error">
                {errors.target_muscles}
              </p>
            ) : null}
          </fieldset>

          <div className="generator-row">
            <div className="field">
              <label className="field__label" htmlFor="generator-duration">
                Длительность, мин <span className="required-mark">*</span>
              </label>
              <div className="duration-control">
                <input
                  id="generator-duration"
                  name="duration"
                  type="number"
                  className={`input${errors.duration ? " input--invalid" : ""}`}
                  min={30}
                  max={120}
                  step={1}
                  value={form.duration}
                  onChange={(event) => updateForm("duration", event.target.value)}
                  aria-invalid={errors.duration ? "true" : undefined}
                  aria-describedby={
                    errors.duration ? "generator-duration-error" : "generator-duration-hint"
                  }
                  data-testid="generator-duration"
                />
                <input
                  type="range"
                  className="range-input"
                  min={30}
                  max={120}
                  step={5}
                  value={Number(form.duration) || 30}
                  onChange={(event) => updateForm("duration", Number(event.target.value))}
                  aria-label="Длительность тренировки, ползунок"
                  data-testid="generator-duration-range"
                />
              </div>
              <p className="field-hint" id="generator-duration-hint">
                От 30 до 120 минут. Шаг ползунка — 5 минут.
              </p>
              {errors.duration ? (
                <p className="field-error" id="generator-duration-error" role="alert" data-testid="generator-duration-error">
                  {errors.duration}
                </p>
              ) : null}
            </div>

            <div className="field">
              <label className="field__label" htmlFor="generator-level">
                Ваш уровень <span className="required-mark">*</span>
              </label>
              <select
                id="generator-level"
                className={`input select${errors.user_level_str ? " input--invalid" : ""}`}
                value={form.user_level_str}
                onChange={(event) =>
                  updateForm("user_level_str", event.target.value as UserLevel | "")
                }
                aria-invalid={errors.user_level_str ? "true" : undefined}
                aria-describedby={
                  errors.user_level_str ? "generator-level-error" : undefined
                }
                data-testid="generator-level"
              >
                <option value="">Выберите уровень</option>
                {levelOptions.map((level) => (
                  <option key={level} value={level}>
                    {LEVEL_LABELS[level] ?? level} ({level})
                  </option>
                ))}
              </select>
              {errors.user_level_str ? (
                <p className="field-error" id="generator-level-error" role="alert" data-testid="generator-level-error">
                  {errors.user_level_str}
                </p>
              ) : null}
            </div>
          </div>

          <fieldset className="form-fieldset">
            <legend className="form-fieldset__legend">Доступный инвентарь</legend>
            <p className="field-hint">
              «Из профиля» — использовать сохранённый инвентарь. «Только собственный вес» передаёт
              пустой список (Body Only).
            </p>
            <div className="choice-grid" role="radiogroup" aria-label="Режим выбора инвентаря">
              <label className="choice">
                <input
                  type="radio"
                  name="equipment-mode"
                  value="profile"
                  checked={form.equipmentMode === "profile"}
                  onChange={() => changeEquipmentMode("profile")}
                  data-testid="generator-equipment-mode-profile"
                />
                <span>
                  <strong>Из профиля</strong>
                  <span className="choice__hint">
                    {user?.equipment?.length
                      ? user.equipment.map((item) => labelFor(EQUIPMENT_LABELS, item)).join(", ")
                      : "инвентарь не задан — собственный вес"}
                  </span>
                </span>
              </label>
              <label className="choice">
                <input
                  type="radio"
                  name="equipment-mode"
                  value="body-only"
                  checked={form.equipmentMode === "body-only"}
                  onChange={() => changeEquipmentMode("body-only")}
                  data-testid="generator-equipment-mode-body-only"
                />
                <span>
                  <strong>Только Body Only</strong>
                  <span className="choice__hint">без инвентаря (пустой список)</span>
                </span>
              </label>
              <label className="choice">
                <input
                  type="radio"
                  name="equipment-mode"
                  value="custom"
                  checked={form.equipmentMode === "custom"}
                  onChange={() => changeEquipmentMode("custom")}
                  data-testid="generator-equipment-mode-custom"
                />
                <span>
                  <strong>Выбрать вручную</strong>
                  <span className="choice__hint">свой набор инвентаря</span>
                </span>
              </label>
            </div>
            {form.equipmentMode === "custom" ? (
              <div className="chip-group" role="group" aria-label="Инвентарь">
                {equipmentOptions.map((item) => {
                  const selected = form.equipment.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      className={`chip chip--equipment${selected ? " chip--selected" : ""}`}
                      aria-pressed={selected}
                      onClick={() => {
                        setErrors((prev) => ({ ...prev, equipment: undefined }));
                        updateForm("equipment", toggleInList(form.equipment, item));
                      }}
                      data-testid={`generator-equipment-${slugify(item)}`}
                    >
                      {selected ? <CheckCircle2 size={16} aria-hidden="true" /> : null}
                      <span>{labelFor(EQUIPMENT_LABELS, item)}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}
            {errors.equipment ? (
              <p className="field-error" role="alert" data-testid="generator-equipment-error">
                {errors.equipment}
              </p>
            ) : null}
          </fieldset>

          <fieldset className="form-fieldset">
            <legend className="form-fieldset__legend">Медицинские ограничения</legend>
            <p className="field-hint">
              «Из профиля» — учесть сохранённые ограничения. «Без ограничений» передаёт пустой
              список и отключает фильтр по травмам.
            </p>
            <div className="choice-grid" role="radiogroup" aria-label="Режим выбора ограничений">
              <label className="choice">
                <input
                  type="radio"
                  name="injuries-mode"
                  value="profile"
                  checked={form.injuriesMode === "profile"}
                  onChange={() => changeInjuriesMode("profile")}
                  data-testid="generator-injuries-mode-profile"
                />
                <span>
                  <strong>Из профиля</strong>
                  <span className="choice__hint">
                    {user?.injuries?.length ? user.injuries.join(", ") : "ограничения не заданы"}
                  </span>
                </span>
              </label>
              <label className="choice">
                <input
                  type="radio"
                  name="injuries-mode"
                  value="none"
                  checked={form.injuriesMode === "none"}
                  onChange={() => changeInjuriesMode("none")}
                  data-testid="generator-injuries-mode-none"
                />
                <span>
                  <strong>Без ограничений</strong>
                  <span className="choice__hint">пустой список ([])</span>
                </span>
              </label>
              <label className="choice">
                <input
                  type="radio"
                  name="injuries-mode"
                  value="custom"
                  checked={form.injuriesMode === "custom"}
                  onChange={() => changeInjuriesMode("custom")}
                  data-testid="generator-injuries-mode-custom"
                />
                <span>
                  <strong>Выбрать вручную</strong>
                  <span className="choice__hint">учитывать только отмеченные</span>
                </span>
              </label>
            </div>
            {form.injuriesMode === "custom" ? (
              <div className="chip-group" role="group" aria-label="Ограничения">
                {injuryOptions.map((injury) => {
                  const selected = form.injuries.includes(injury);
                  return (
                    <button
                      key={injury}
                      type="button"
                      className={`chip chip--injury${selected ? " chip--selected" : ""}`}
                      aria-pressed={selected}
                      onClick={() => {
                        setErrors((prev) => ({ ...prev, injuries: undefined }));
                        updateForm("injuries", toggleInList(form.injuries, injury));
                      }}
                      data-testid={`generator-injury-${slugify(injury)}`}
                    >
                      {selected ? <CheckCircle2 size={16} aria-hidden="true" /> : null}
                      <span>{injury}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}
            {errors.injuries ? (
              <p className="field-error" role="alert" data-testid="generator-injuries-error">
                {errors.injuries}
              </p>
            ) : null}
          </fieldset>

          <div className="form-actions">
            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={submitting || metaLoading || !meta}
              data-testid="generator-submit"
            >
              {submitting ? (
                <>
                  <span className="spinner spinner--sm" aria-hidden="true" />
                  <span>Генерируем план…</span>
                </>
              ) : (
                <>
                  <Sparkles size={20} aria-hidden="true" />
                  <span>Создать программу</span>
                </>
              )}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleReset}
              disabled={submitting}
              data-testid="generator-reset"
            >
              <RotateCcw size={18} aria-hidden="true" />
              <span>Сбросить анкету</span>
            </button>
          </div>
            </>
          )}
        </form>

        {!isInitialLoading ? (
        <aside className="generator-aside" aria-label="Данные профиля и подсказки">
          <section className="card" data-testid="generator-profile-summary">
            <h2 className="card__title">
              <UserRound size={20} aria-hidden="true" />
              Ваш профиль
            </h2>
            <dl className="info-list">
              <div>
                <dt>Уровень</dt>
                <dd>
                  {user?.level ? (
                    <span className="badge badge--primary">{LEVEL_LABELS[user.level] ?? user.level}</span>
                  ) : (
                    <span className="muted">не указан — выберите в анкете</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Инвентарь</dt>
                <dd>{user?.equipment?.length ? user.equipment.join(", ") : "собственный вес"}</dd>
              </div>
              <div>
                <dt>Ограничения</dt>
                <dd>{user?.injuries?.length ? user.injuries.join(", ") : "не заданы"}</dd>
              </div>
            </dl>
            <Link prefetch={false} href="/profile" className="btn btn-secondary btn-sm" data-testid="generator-profile-link">
              Изменить профиль
            </Link>
          </section>

          {lastWorkoutId ? (
            <section className="card" data-testid="generator-last-workout">
              <h2 className="card__title">
                <Play size={20} aria-hidden="true" />
                Последняя тренировка
              </h2>
              <p className="card__text">
                Сохранённый план #{lastWorkoutId} можно открыть и продолжить выполнение.
              </p>
              <Link prefetch={false}
                href={`/workout/${lastWorkoutId}`}
                className="btn btn-secondary"
                data-testid="generator-last-workout-link"
              >
                <Dumbbell size={18} aria-hidden="true" />
                <span>Открыть тренировку #{lastWorkoutId}</span>
              </Link>
            </section>
          ) : null}

          <section className="alert alert--warning" role="note">
            <AlertTriangle size={18} aria-hidden="true" />
            <span>
              План формируется с учётом ограничений, но не заменяет консультацию врача. При боли
              или головокружении прекратите упражнение.
            </span>
          </section>
        </aside>
        ) : null}
      </div>

      {!isInitialLoading ? (
      <section
        className="generator-result"
        aria-labelledby="generator-result-title"
        aria-busy={submitting}
        data-testid="generator-result"
      >
        {submitting ? (
          <div className="loading-block" role="status" data-testid="generator-loading">
            <span className="spinner" aria-hidden="true" />
            <span>Подбираем безопасные упражнения и объяснения…</span>
          </div>
        ) : null}

        {result ? (
          <>
            <div className="result-header">
              <div>
                <p className="eyebrow">План сформирован</p>
                <h2 id="generator-result-title" className="section-title">
                  Тренировка #{result.workout_id}
                </h2>
              </div>
              <div className="result-actions">
                <Link prefetch={false}
                  href={`/workout/${result.workout_id}`}
                  className="btn btn-primary btn-lg"
                  data-testid="generator-start-workout"
                >
                  <Play size={20} aria-hidden="true" />
                  <span>Начать выполнение</span>
                </Link>
                <Link prefetch={false} href="/history" className="btn btn-secondary" data-testid="generator-history-link">
                  <CalendarClock size={18} aria-hidden="true" />
                  <span>История</span>
                </Link>
              </div>
            </div>

            {result.message ? (
              <div className="alert alert--warning" role="status" data-testid="generator-result-message">
                <AlertTriangle size={18} aria-hidden="true" />
                <span>{result.message}</span>
              </div>
            ) : null}

            <SafetyPanel safety={result.safety} testIdPrefix="generator-safety" />

            <section aria-labelledby="generator-plan-title" className="result-section">
              <h3 id="generator-plan-title" className="result-section__title">
                Основная часть
              </h3>
              {result.plan.length > 0 ? (
                <ul className="plan-list" data-testid="generator-plan">
                  {result.plan.map((exercise) => (
                    <li key={`${exercise.workout_item_id}-${exercise.id}`}>
                      <ExercisePlanCard
                        exercise={exercise}
                        testIdPrefix="generator-plan"
                        onOpenXai={(item) => {
                          lastXaiTriggerRef.current = document.activeElement as HTMLElement | null;
                          setXaiExercise(item);
                        }}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted" data-testid="generator-plan-empty">
                  Основные упражнения не подобраны.
                </p>
              )}
            </section>

            <section aria-labelledby="generator-cooldown-title" className="result-section">
              <h3 id="generator-cooldown-title" className="result-section__title">
                Заминка
              </h3>
              {result.cooldown.length > 0 ? (
                <ul className="plan-list" data-testid="generator-cooldown">
                  {result.cooldown.map((exercise) => (
                    <li key={`${exercise.workout_item_id}-${exercise.id}`}>
                      <ExercisePlanCard
                        exercise={exercise}
                        testIdPrefix="generator-cooldown"
                        onOpenXai={(item) => {
                          lastXaiTriggerRef.current = document.activeElement as HTMLElement | null;
                          setXaiExercise(item);
                        }}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted" data-testid="generator-cooldown-empty">
                  Заминка не подобрана.
                </p>
              )}
            </section>
          </>
        ) : !submitting ? (
          <div className="state-card" data-testid="generator-empty">
            <Sparkles size={32} aria-hidden="true" />
            <h2 id="generator-result-title">План появится здесь</h2>
            <p>
              Выберите мышцы, длительность и уровень, затем нажмите «Создать программу». Каждое
              упражнение будет сопровождаться объяснением «Почему рекомендовано?».
            </p>
          </div>
        ) : null}
      </section>
      ) : null}

      {xaiExercise ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeXai();
            }
          }}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="xai-modal-title"
            data-testid="xai-modal"
          >
            <div className="modal__header">
              <div>
                <p className="eyebrow">Объяснение рекомендации (XAI)</p>
                <h2 id="xai-modal-title" className="modal__title">
                  Почему рекомендовано?
                </h2>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                className="icon-button"
                onClick={closeXai}
                aria-label="Закрыть объяснение"
                data-testid="xai-modal-close"
              >
                <X size={22} aria-hidden="true" />
              </button>
            </div>
            <h3 className="modal__exercise">{xaiExercise.title}</h3>
            <div className="badge-list">
              <span className="badge badge--primary">{xaiExercise.slot_type}</span>
              <span className="badge badge--neutral">
                {labelFor(MUSCLE_LABELS, xaiExercise.body_part)}
              </span>
              <span className="badge badge--neutral">
                {labelFor(EQUIPMENT_LABELS, xaiExercise.equipment)}
              </span>
              {xaiExercise.safety_verified ? (
                <span className="badge badge--success">
                  <ShieldCheck size={12} aria-hidden="true" />
                  Проверено SafetyFilter
                </span>
              ) : null}
            </div>
            <p className="xai-text" data-testid="xai-modal-text">
              {xaiExercise.xai}
            </p>
            <p className="field-hint">
              Объяснение сформировано recommendation-ядром backend: SafetyFilter → k-NN и веса
              профиля → TemplateEngine.
            </p>
            <div className="modal__actions">
              <button type="button" className="btn btn-primary" onClick={closeXai} data-testid="xai-modal-ok">
                Понятно
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
