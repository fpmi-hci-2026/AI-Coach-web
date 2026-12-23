"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Save,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { ApiError, api, parseContentRange } from "@/lib/api/client";
import type { User, UserLevel, UserRole } from "@/lib/api/types";
import { pageForSkip, totalPages } from "@/lib/history";
import { LEVEL_LABELS } from "@/lib/labels";

const USERS_PAGE_SIZE = 10;

interface UsersManagerProps {
  token: string;
  onUnauthorized: () => void;
  onChanged: () => void;
}

function roleLabel(role: UserRole): string {
  return role === "admin" ? "Администратор" : "Пользователь";
}

export function UsersManager({ token, onUnauthorized, onChanged }: UsersManagerProps) {
  const [items, setItems] = useState<User[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [skip, setSkip] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [roleDrafts, setRoleDrafts] = useState<Record<number, UserRole>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const result = await api.listUsers({ skip, limit: USERS_PAGE_SIZE }, token);
        if (!active) {
          return;
        }
        setItems(result.items);
        setTotal(parseContentRange(result.contentRange));
        setRoleDrafts(
          Object.fromEntries(result.items.map((item) => [item.id, item.role])) as Record<
            number,
            UserRole
          >,
        );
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
            : "Не удалось загрузить пользователей.",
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

  const handleSaveRole = async (user: User) => {
    const nextRole = roleDrafts[user.id] ?? user.role;
    if (nextRole === user.role) {
      return;
    }
    setSavingId(user.id);
    setActionError(null);
    setActionSuccess(null);
    try {
      const updated = await api.updateUserRole(user.id, { role: nextRole }, token);
      setItems((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setRoleDrafts((prev) => ({ ...prev, [updated.id]: updated.role }));
      setActionSuccess(
        `Роль пользователя «${updated.name}» изменена на «${roleLabel(updated.role)}».`,
      );
      onChanged();
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        onUnauthorized();
        return;
      }
      setActionError(
        error instanceof Error && error.message
          ? error.message
          : "Не удалось изменить роль пользователя.",
      );
    } finally {
      setSavingId(null);
    }
  };

  const pages = totalPages(total, USERS_PAGE_SIZE);
  const currentPage = pageForSkip(skip, USERS_PAGE_SIZE);
  const hasPrev = skip > 0 && !loading;
  const hasNext = !loading && (total !== null ? skip + USERS_PAGE_SIZE < total : items.length >= USERS_PAGE_SIZE);

  return (
    <section className="admin-panel" aria-labelledby="admin-users-title" data-testid="admin-users-panel">
      <div className="admin-panel__intro">
        <h3 id="admin-users-title" className="section-title">
          Пользователи
        </h3>
        <p className="card__text">
          Список зарегистрированных аккаунтов и смена роли через PUT /api/admin/users/&#123;id&#125;.
          Роли: user и admin.
        </p>
      </div>

      {actionError ? (
        <div className="alert alert--error" role="alert" data-testid="admin-users-error">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      ) : null}
      {actionSuccess ? (
        <div className="alert alert--success" role="status" data-testid="admin-users-success">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{actionSuccess}</span>
        </div>
      ) : null}

      <div className="card admin-list-card">
        <div className="section-header">
          <h4 className="card__title">
            <UserRound size={20} aria-hidden="true" />
            Список пользователей
          </h4>
          <span className="badge badge--neutral" data-testid="admin-users-count">
            {loading ? "…" : `Всего: ${total ?? items.length}`}
          </span>
        </div>

        {loading ? (
          <div className="loading-block loading-block--compact" role="status" data-testid="admin-users-loading">
            <span className="spinner" aria-hidden="true" />
            <span>Загружаем пользователей…</span>
          </div>
        ) : loadError ? (
          <div className="alert alert--error" role="alert" data-testid="admin-users-load-error">
            <AlertTriangle size={18} aria-hidden="true" />
            <div className="alert__body">
              <span>{loadError}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setReloadKey((key) => key + 1)}
                data-testid="admin-users-retry"
              >
                <RotateCcw size={16} aria-hidden="true" />
                <span>Повторить</span>
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <p className="muted" data-testid="admin-users-empty">
            Пользователи не найдены.
          </p>
        ) : (
          <>
            <ul className="admin-list" data-testid="admin-users-list">
              {items.map((item) => {
                const selectedRole = roleDrafts[item.id] ?? item.role;
                const isSaving = savingId === item.id;
                return (
                  <li key={item.id} className="admin-row admin-row--user" data-testid={`admin-user-row-${item.id}`}>
                    <div className="admin-row__main">
                      <p className="admin-row__title">
                        {item.name}
                        <span className="admin-row__id">#{item.id}</span>
                        <span
                          className={`badge ${item.role === "admin" ? "badge--warning" : "badge--primary"}`}
                          data-testid={`admin-user-current-role-${item.id}`}
                        >
                          {item.role === "admin" ? <ShieldCheck size={12} aria-hidden="true" /> : null}
                          {roleLabel(item.role)}
                        </span>
                      </p>
                      <p className="admin-row__meta">
                        <span>{item.email}</span>
                      </p>
                      <p className="admin-row__meta admin-row__meta--chips">
                        <span className="badge badge--neutral">
                          {item.level
                            ? LEVEL_LABELS[item.level as UserLevel] ?? item.level
                            : "Уровень не указан"}
                        </span>
                        <span className="badge badge--neutral">
                          Инвентарь: {item.equipment.length}
                        </span>
                        <span className="badge badge--neutral">
                          Ограничения: {item.injuries.length}
                        </span>
                      </p>
                    </div>
                    <div className="admin-row__actions admin-row__actions--role">
                      <div className="field field--compact">
                        <label className="field__label" htmlFor={`admin-user-role-${item.id}`}>
                          Роль
                        </label>
                        <select
                          id={`admin-user-role-${item.id}`}
                          className="input select select--compact"
                          value={selectedRole}
                          onChange={(event) =>
                            setRoleDrafts((prev) => ({
                              ...prev,
                              [item.id]: event.target.value as UserRole,
                            }))
                          }
                          disabled={isSaving}
                          data-testid={`admin-user-role-${item.id}`}
                        >
                          <option value="user">Пользователь (user)</option>
                          <option value="admin">Администратор (admin)</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => void handleSaveRole(item)}
                        disabled={isSaving || selectedRole === item.role || savingId !== null}
                        aria-label={`Сохранить роль пользователя: ${item.name}`}
                        data-testid={`admin-user-save-${item.id}`}
                      >
                        <Save size={16} aria-hidden="true" />
                        <span>{isSaving ? "Сохраняем…" : "Сохранить роль"}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <nav className="pagination" aria-label="Постраничная навигация пользователей">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSkip((value) => Math.max(0, value - USERS_PAGE_SIZE))}
                disabled={!hasPrev}
                data-testid="admin-users-prev"
              >
                <ChevronLeft size={18} aria-hidden="true" />
                <span>Назад</span>
              </button>
              <span className="pagination__label" aria-live="polite" data-testid="admin-users-page">
                {currentPage}
                {pages !== null ? ` / ${pages}` : ""}
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSkip((value) => value + USERS_PAGE_SIZE)}
                disabled={!hasNext}
                data-testid="admin-users-next"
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
