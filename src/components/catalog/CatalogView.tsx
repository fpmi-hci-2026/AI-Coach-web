"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ApiError, api } from "@/lib/api/client";
import type { Exercise, ExerciseSort, FormDataResponse, UserLevel } from "@/lib/api/types";
import {
  EQUIPMENT_LABELS,
  EXERCISE_TYPE_LABELS,
  LEVEL_LABELS,
  MUSCLE_LABELS,
  labelFor,
} from "@/lib/labels";

const PAGE_SIZE = 12;

interface Filters {
  q: string;
  body_part: string;
  equipment: string;
  level: string;
  type: string;
}

const EMPTY_FILTERS: Filters = {
  q: "",
  body_part: "",
  equipment: "",
  level: "",
  type: "",
};

const LEVELS: UserLevel[] = ["Beginner", "Intermediate", "Expert"];
const TYPES = Object.keys(EXERCISE_TYPE_LABELS);
const SORT_OPTIONS: Array<{ value: "" | ExerciseSort; label: string }> = [
  { value: "", label: "По умолчанию" },
  { value: "title_asc", label: "Название А→Я" },
  { value: "title_desc", label: "Название Я→А" },
  { value: "id_asc", label: "Сначала по ID ↑" },
  { value: "id_desc", label: "Сначала по ID ↓" },
];

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

export function CatalogView() {
  const { token, logout } = useAuth();
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [sort, setSort] = useState<"" | ExerciseSort>("");
  const [skip, setSkip] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  const [items, setItems] = useState<Exercise[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [meta, setMeta] = useState<FormDataResponse | null>(null);
  const [metaError, setMetaError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api
      .getFormData(controller.signal)
      .then((data) => {
        setMeta(data);
        setMetaError(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) {
          return;
        }
        setMetaError(true);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const loadExercises = async () => {
      await Promise.resolve();
      if (!active) {
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const result = await api.searchExercises(
          {
            q: submittedQuery,
            body_part: filters.body_part,
            equipment: filters.equipment,
            level: filters.level as UserLevel | "",
            type: filters.type,
            sort: sort || undefined,
            skip,
            limit: PAGE_SIZE,
          },
          { token, signal: controller.signal },
        );
        if (!active) {
          return;
        }
        setItems(result.items);
        setTotal(result.total);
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
            : "Не удалось загрузить упражнения. Попробуйте ещё раз.",
        );
      } finally {
        if (active && !controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void loadExercises();
    return () => {
      active = false;
      controller.abort();
    };
  }, [
    token,
    logout,
    submittedQuery,
    filters.body_part,
    filters.equipment,
    filters.level,
    filters.type,
    sort,
    skip,
    reloadKey,
  ]);

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSkip(0);
    setSubmittedQuery(filters.q.trim());
    setReloadKey((key) => key + 1);
  };

  const handleSelectChange = (name: keyof Filters, value: string) => {
    setFilters((prev) => ({ ...prev, [name]: value }));
    setSkip(0);
  };

  const handleSortChange = (value: string) => {
    setSort(value as "" | ExerciseSort);
    setSkip(0);
  };

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    setSubmittedQuery("");
    setSort("");
    setSkip(0);
    setReloadKey((key) => key + 1);
  };

  const totalPages =
    total !== null && total > 0 ? Math.max(1, Math.ceil(total / PAGE_SIZE)) : null;
  const currentPage = Math.floor(skip / PAGE_SIZE) + 1;
  const hasPrev = skip > 0 && !loading;
  const hasNext =
    !loading && (total !== null ? skip + PAGE_SIZE < total : items.length === PAGE_SIZE);
  const levelOptions = meta?.levels?.length ? meta.levels : LEVELS;
  const typeOptions = meta?.types?.length ? meta.types : TYPES;

  return (
    <div className="container catalog">
      <header className="page-header">
        <p className="eyebrow">Библиотека упражнений</p>
        <h1 className="page-title">Каталог упражнений</h1>
        <p className="page-subtitle">
          Найдите упражнение по названию, группе мышц, инвентарю и уровню подготовки.
        </p>
      </header>

      <section className="filters-panel" aria-label="Поиск и фильтры каталога">
        <form className="search-form" role="search" onSubmit={handleSearchSubmit}>
          <div className="field field--grow">
            <label className="field__label" htmlFor="catalog-search">
              Поиск по названию
            </label>
            <div className="input-with-icon">
              <Search size={18} className="input-with-icon__icon" aria-hidden="true" />
              <input
                id="catalog-search"
                type="search"
                className="input input--with-icon"
                placeholder="Например, приседания или мост"
                value={filters.q}
                onChange={(event) =>
                  setFilters((prev) => ({ ...prev, q: event.target.value }))
                }
                maxLength={100}
                data-testid="catalog-search"
              />
            </div>
          </div>
          <div className="search-form__actions">
            <button type="submit" className="btn btn-primary" data-testid="catalog-search-submit">
              <Search size={18} aria-hidden="true" />
              <span>Найти</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleReset}
              data-testid="catalog-reset"
            >
              <RotateCcw size={18} aria-hidden="true" />
              <span>Сбросить</span>
            </button>
          </div>
        </form>

        <div className="filters-heading">
          <SlidersHorizontal size={18} aria-hidden="true" />
          <h2 className="filters-heading__title">Фильтры</h2>
        </div>

        <div className="filters-grid">
          <div className="field">
            <label className="field__label" htmlFor="catalog-muscle">
              Группа мышц
            </label>
            <select
              id="catalog-muscle"
              className="input select"
              value={filters.body_part}
              onChange={(event) => handleSelectChange("body_part", event.target.value)}
              disabled={!meta}
              data-testid="catalog-filter-body-part"
            >
              <option value="">{meta ? "Все группы мышц" : "Загрузка…"}</option>
              {meta?.muscles.map((muscle) => (
                <option key={muscle} value={muscle}>
                  {labelFor(MUSCLE_LABELS, muscle)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="catalog-equipment">
              Инвентарь
            </label>
            <select
              id="catalog-equipment"
              className="input select"
              value={filters.equipment}
              onChange={(event) => handleSelectChange("equipment", event.target.value)}
              disabled={!meta}
              data-testid="catalog-filter-equipment"
            >
              <option value="">{meta ? "Любой инвентарь" : "Загрузка…"}</option>
              {meta?.equipment.map((equipment) => (
                <option key={equipment} value={equipment}>
                  {labelFor(EQUIPMENT_LABELS, equipment)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="catalog-level">
              Уровень подготовки
            </label>
            <select
              id="catalog-level"
              className="input select"
              value={filters.level}
              onChange={(event) => handleSelectChange("level", event.target.value)}
              data-testid="catalog-filter-level"
            >
              <option value="">Любой уровень</option>
              {levelOptions.map((level) => (
                <option key={level} value={level}>
                  {LEVEL_LABELS[level] ?? level}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="catalog-type">
              Тип упражнения
            </label>
            <select
              id="catalog-type"
              className="input select"
              value={filters.type}
              onChange={(event) => handleSelectChange("type", event.target.value)}
              data-testid="catalog-filter-type"
            >
              <option value="">Все типы</option>
              {typeOptions.map((type) => (
                <option key={type} value={type}>
                  {labelFor(EXERCISE_TYPE_LABELS, type)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="catalog-sort">
              Сортировка
            </label>
            <select
              id="catalog-sort"
              className="input select"
              value={sort}
              onChange={(event) => handleSortChange(event.target.value)}
              data-testid="catalog-sort"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value || "default"} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {metaError ? (
          <div className="alert alert--warning" role="status" data-testid="catalog-meta-warning">
            <AlertTriangle size={18} aria-hidden="true" />
            <span>
              Справочник мышц и инвентаря временно недоступен. Поиск по названию и фильтры по
              уровню и типу продолжают работать.
            </span>
          </div>
        ) : null}
      </section>

      <section className="catalog-results" aria-labelledby="catalog-results-title" aria-busy={loading}>
        <div className="results-toolbar">
          <h2 id="catalog-results-title" className="section-title">
            Результаты
          </h2>
          <div className="results-toolbar__meta">
            <span className="results-count" role="status" aria-live="polite" data-testid="catalog-total">
              Найдено упражнений: {loading ? "…" : (total ?? items.length)}
            </span>
            <span className="results-page" data-testid="catalog-page">
              Страница {currentPage}
              {totalPages !== null ? ` из ${totalPages}` : ""}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="loading-block" role="status" data-testid="catalog-loading">
            <span className="spinner" aria-hidden="true" />
            <span>Загружаем упражнения…</span>
          </div>
        ) : error ? (
          <div className="state-card state-card--error" role="alert" data-testid="catalog-error">
            <AlertTriangle size={32} aria-hidden="true" />
            <h2>Не удалось загрузить каталог</h2>
            <p>{error}</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setReloadKey((key) => key + 1)}
              data-testid="catalog-retry"
            >
              Повторить загрузку
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="state-card" data-testid="catalog-empty">
            <Search size={32} aria-hidden="true" />
            <h2>Ничего не найдено</h2>
            <p>
              Попробуйте изменить запрос или сбросить фильтры — например, выбрать другую группу
              мышц или уровень подготовки.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleReset}
              data-testid="catalog-empty-reset"
            >
              Сбросить фильтры
            </button>
          </div>
        ) : (
          <>
            <ul className="catalog-grid" data-testid="catalog-list">
              {items.map((exercise) => (
                <li key={exercise.id} className="catalog-grid__item">
                  <article className="exercise-card" data-testid="catalog-card">
                    <div className="exercise-card__badges">
                      <span className="badge badge--primary">
                        {labelFor(EXERCISE_TYPE_LABELS, exercise.type)}
                      </span>
                      <span className={`badge badge--level badge--level-${exercise.level.toLowerCase()}`}>
                        {LEVEL_LABELS[exercise.level] ?? exercise.level}
                      </span>
                    </div>
                    <h3 className="exercise-card__title">{exercise.title}</h3>
                    <p className="exercise-card__meta">
                      <span>{labelFor(MUSCLE_LABELS, exercise.body_part)}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{labelFor(EQUIPMENT_LABELS, exercise.equipment)}</span>
                    </p>
                    <p className="exercise-card__desc">
                      {exercise.desc?.trim() || "Описание техники выполнения не указано."}
                    </p>
                    <div className="exercise-card__footer">
                      <span className="badge badge--neutral">
                        {exercise.is_compound === 1 ? "Базовое" : "Изолирующее"}
                      </span>
                      <span className="exercise-card__id">#{exercise.id}</span>
                    </div>
                  </article>
                </li>
              ))}
            </ul>

            <nav className="pagination" aria-label="Постраничная навигация каталога">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSkip((value) => Math.max(0, value - PAGE_SIZE))}
                disabled={!hasPrev}
                data-testid="catalog-prev"
              >
                <ChevronLeft size={18} aria-hidden="true" />
                <span>Назад</span>
              </button>
              <span className="pagination__label" aria-live="polite">
                {currentPage}
                {totalPages !== null ? ` / ${totalPages}` : ""}
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSkip((value) => value + PAGE_SIZE)}
                disabled={!hasNext}
                data-testid="catalog-next"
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
