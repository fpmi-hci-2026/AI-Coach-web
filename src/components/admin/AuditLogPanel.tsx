"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Filter,
  RotateCcw,
} from "lucide-react";
import { ApiError, api, parseContentRange } from "@/lib/api/client";
import type { AuditLogEntry } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";
import {
  AUDIT_STATUSES,
  EMPTY_AUDIT_FILTERS,
  buildAuditParams,
  formatAuditPayload,
  parsePositiveId,
  type AuditFilterValues,
  type AuditStatus,
} from "@/lib/admin";
import { pageForSkip, totalPages } from "@/lib/history";

const AUDIT_PAGE_SIZE = 10;

interface AuditLogPanelProps {
  token: string;
  onUnauthorized: () => void;
}

export function AuditLogPanel({ token, onUnauthorized }: AuditLogPanelProps) {
  const [draftFilters, setDraftFilters] = useState<AuditFilterValues>(EMPTY_AUDIT_FILTERS);
  const [filters, setFilters] = useState<AuditFilterValues>(EMPTY_AUDIT_FILTERS);
  const [filterError, setFilterError] = useState<string | null>(null);

  const [items, setItems] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [skip, setSkip] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const params = buildAuditParams(filters, { skip, limit: AUDIT_PAGE_SIZE });
        const result = await api.listAuditLog(params, token);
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
            : "Не удалось загрузить журнал аудита.",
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
  }, [token, onUnauthorized, filters, skip, reloadKey]);

  const handleApplyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (draftFilters.user_id.trim() && parsePositiveId(draftFilters.user_id) === null) {
      setFilterError("ID пользователя должен быть положительным целым числом.");
      return;
    }
    setFilterError(null);
    setSkip(0);
    setFilters({ ...draftFilters });
    setReloadKey((key) => key + 1);
  };

  const handleResetFilters = () => {
    setDraftFilters(EMPTY_AUDIT_FILTERS);
    setFilters(EMPTY_AUDIT_FILTERS);
    setFilterError(null);
    setSkip(0);
    setReloadKey((key) => key + 1);
  };

  const pages = totalPages(total, AUDIT_PAGE_SIZE);
  const currentPage = pageForSkip(skip, AUDIT_PAGE_SIZE);
  const hasPrev = skip > 0 && !loading;
  const hasNext =
    !loading &&
    (total !== null ? skip + AUDIT_PAGE_SIZE < total : items.length >= AUDIT_PAGE_SIZE);

  return (
    <section className="admin-panel" aria-labelledby="admin-audit-title" data-testid="admin-audit-panel">
      <div className="admin-panel__intro">
        <h3 id="admin-audit-title" className="section-title">
          Журнал аудита
        </h3>
        <p className="card__text">
          Действия администраторов и MCP-агента (актор mcp-agent) из /api/admin/audit-log: кто,
          что и когда сделал, со статусом success / error / denied. Секретные поля в payload
          замаскированы сервером.
        </p>
      </div>

      <form
        className="card audit-filters"
        onSubmit={handleApplyFilters}
        noValidate
        aria-label="Фильтры журнала аудита"
        data-testid="admin-audit-filter-form"
      >
        <div className="section-header">
          <h4 className="card__title">
            <Filter size={20} aria-hidden="true" />
            Фильтры
          </h4>
        </div>
        <div className="filters-grid">
          <div className="field">
            <label className="field__label" htmlFor="admin-audit-action">
              Действие (action)
            </label>
            <input
              id="admin-audit-action"
              type="text"
              className="input"
              placeholder="Например, generate_workout"
              value={draftFilters.action}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, action: event.target.value }))
              }
              data-testid="admin-audit-filter-action"
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="admin-audit-user">
              ID пользователя
            </label>
            <input
              id="admin-audit-user"
              type="text"
              inputMode="numeric"
              className={`input${filterError ? " input--invalid" : ""}`}
              placeholder="Например, 1"
              value={draftFilters.user_id}
              onChange={(event) => {
                setDraftFilters((prev) => ({ ...prev, user_id: event.target.value }));
                setFilterError(null);
              }}
              aria-invalid={filterError ? "true" : undefined}
              aria-describedby={filterError ? "admin-audit-filter-error" : undefined}
              data-testid="admin-audit-filter-user"
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="admin-audit-status">
              Статус
            </label>
            <select
              id="admin-audit-status"
              className="input select"
              value={draftFilters.status}
              onChange={(event) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  status: event.target.value as "" | AuditStatus,
                }))
              }
              data-testid="admin-audit-filter-status"
            >
              <option value="">Все статусы</option>
              {AUDIT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>
        {filterError ? (
          <p className="field-error" id="admin-audit-filter-error" role="alert" data-testid="admin-audit-filter-error">
            {filterError}
          </p>
        ) : null}
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" data-testid="admin-audit-filter-submit">
            <Filter size={18} aria-hidden="true" />
            <span>Применить фильтры</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleResetFilters}
            data-testid="admin-audit-filter-reset"
          >
            <RotateCcw size={18} aria-hidden="true" />
            <span>Сбросить</span>
          </button>
        </div>
      </form>

      <div className="card admin-list-card">
        <div className="section-header">
          <h4 className="card__title">
            <ClipboardList size={20} aria-hidden="true" />
            Записи аудита
          </h4>
          <span className="badge badge--neutral" data-testid="admin-audit-count">
            {loading ? "…" : `Всего: ${total ?? items.length}`}
          </span>
        </div>

        {loading ? (
          <div className="loading-block loading-block--compact" role="status" data-testid="admin-audit-loading">
            <span className="spinner" aria-hidden="true" />
            <span>Загружаем журнал аудита…</span>
          </div>
        ) : loadError ? (
          <div className="alert alert--error" role="alert" data-testid="admin-audit-load-error">
            <AlertTriangle size={18} aria-hidden="true" />
            <div className="alert__body">
              <span>{loadError}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setReloadKey((key) => key + 1)}
                data-testid="admin-audit-retry"
              >
                <RotateCcw size={16} aria-hidden="true" />
                <span>Повторить</span>
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <p className="muted" data-testid="admin-audit-empty">
            Записей аудита не найдено. Измените фильтры или выполните действие в админке.
          </p>
        ) : (
          <>
            <ul className="admin-list" data-testid="admin-audit-list">
              {items.map((entry) => (
                <li key={entry.id} className="admin-row admin-row--audit" data-testid={`admin-audit-row-${entry.id}`}>
                  <div className="admin-row__main">
                    <p className="admin-row__title">
                      <code className="flag-code">{entry.action}</code>
                      <span className="admin-row__id">#{entry.id}</span>
                      <span
                        className={`badge ${
                          entry.status === "success"
                            ? "badge--success"
                            : entry.status === "denied"
                              ? "badge--warning"
                              : "badge--danger"
                        }`}
                        data-testid={`admin-audit-status-${entry.id}`}
                      >
                        {entry.status}
                      </span>
                    </p>
                    <p className="admin-row__meta">
                      <span>{formatDateTime(entry.created_at)}</span>
                      <span aria-hidden="true"> · </span>
                      <span>Актор: {entry.actor}</span>
                      {entry.user_id !== null && entry.user_id !== undefined ? (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span>Пользователь #{entry.user_id}</span>
                        </>
                      ) : null}
                    </p>
                    {entry.detail ? (
                      <p className="admin-row__meta">Детали: {entry.detail}</p>
                    ) : null}
                    <details className="audit-payload">
                      <summary>Payload</summary>
                      <pre className="code-block">{formatAuditPayload(entry.payload)}</pre>
                    </details>
                  </div>
                </li>
              ))}
            </ul>

            <nav className="pagination" aria-label="Постраничная навигация журнала аудита">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSkip((value) => Math.max(0, value - AUDIT_PAGE_SIZE))}
                disabled={!hasPrev}
                data-testid="admin-audit-prev"
              >
                <ChevronLeft size={18} aria-hidden="true" />
                <span>Назад</span>
              </button>
              <span className="pagination__label" aria-live="polite" data-testid="admin-audit-page">
                {currentPage}
                {pages !== null ? ` / ${pages}` : ""}
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSkip((value) => value + AUDIT_PAGE_SIZE)}
                disabled={!hasNext}
                data-testid="admin-audit-next"
              >
                <span>Вперёд</span>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </nav>
          </>
        )}
      </div>
    </section>
  );
}
