"use client";

import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import {
  AlertTriangle,
  BookOpen,
  ClipboardList,
  Dumbbell,
  ListChecks,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AuditLogPanel } from "@/components/admin/AuditLogPanel";
import { DifficultyWordsManager } from "@/components/admin/DifficultyWordsManager";
import { ExercisesManager } from "@/components/admin/ExercisesManager";
import { SettingsManager } from "@/components/admin/SettingsManager";
import { SimpleReferenceManager } from "@/components/admin/SimpleReferenceManager";
import { UsersManager } from "@/components/admin/UsersManager";
import { ApiError, api } from "@/lib/api/client";
import type { AdminStats } from "@/lib/api/types";

type AdminTab =
  | "overview"
  | "injuries"
  | "equipment"
  | "words"
  | "settings"
  | "users"
  | "exercises"
  | "audit";

const TABS: Array<{
  id: AdminTab;
  label: string;
  icon: typeof ShieldCheck;
}> = [
  { id: "overview", label: "Обзор", icon: ShieldCheck },
  { id: "injuries", label: "Ограничения", icon: AlertTriangle },
  { id: "equipment", label: "Инвентарь", icon: Dumbbell },
  { id: "words", label: "Слова сложности", icon: BookOpen },
  { id: "settings", label: "Веса модели", icon: SlidersHorizontal },
  { id: "users", label: "Пользователи", icon: UserRound },
  { id: "exercises", label: "Упражнения", icon: ListChecks },
  { id: "audit", label: "Аудит", icon: ClipboardList },
];

export function AdminView() {
  const { token, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [statsReloadKey, setStatsReloadKey] = useState(0);
  const [statsVersion, setStatsVersion] = useState(0);

  useEffect(() => {
    if (!token) {
      return;
    }
    let active = true;
    const load = async () => {
      setStatsLoading(true);
      setStatsError(null);
      try {
        const data = await api.getAdminStats(token);
        if (active) {
          setStats(data);
        }
      } catch (error: unknown) {
        if (!active) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          logout();
          return;
        }
        setStats(null);
        setStatsError(
          error instanceof Error && error.message
            ? error.message
            : "Не удалось загрузить статистику админки.",
        );
      } finally {
        if (active) {
          setStatsLoading(false);
        }
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [token, logout, statsReloadKey, statsVersion]);

  const handleChanged = useCallback(() => {
    setStatsVersion((value) => value + 1);
  }, []);

  const loadInjuries = useCallback(
    (authToken: string) => api.listInjuries({ skip: 0, limit: 100 }, authToken),
    [],
  );
  const loadEquipment = useCallback(
    (authToken: string) => api.listEquipment({ skip: 0, limit: 100 }, authToken),
    [],
  );

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TABS.length - 1;
    }
    if (nextIndex === null) {
      return;
    }
    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    buttons[nextIndex]?.focus();
  };

  const authToken = token ?? "";

  return (
    <div className="container admin-view" data-testid="admin-page">
      <header className="page-header">
        <p className="eyebrow">Панель администратора</p>
        <h1 className="page-title">Администрирование</h1>
        <p className="page-subtitle">
          Управление справочниками ограничений, инвентаря и слов сложности, весами модели,
          ролями пользователей, а также просмотр каталога и журнала аудита. Изменения применяются
          без перезапуска сервера.
        </p>
      </header>

      <div className="admin-tabs" role="tablist" aria-label="Разделы администрирования" onKeyDown={(event) => {
        const index = TABS.findIndex((tab) => tab.id === activeTab);
        handleTabKeyDown(event, index >= 0 ? index : 0);
      }}>
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`admin-tab-${tab.id}`}
              aria-selected={isActive}
              aria-controls={`admin-panel-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              className={`admin-tab${isActive ? " admin-tab--active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
              data-testid={`admin-tab-${tab.id}`}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`admin-panel-${activeTab}`}
        aria-labelledby={`admin-tab-${activeTab}`}
        tabIndex={0}
        className="admin-tabpanel"
        data-testid={`admin-tabpanel-${activeTab}`}
      >
        {activeTab === "overview" ? (
          <section className="admin-panel" aria-labelledby="admin-overview-title" data-testid="admin-overview">
            <div className="admin-panel__intro">
              <h2 id="admin-overview-title" className="section-title">
                Сводка по системе
              </h2>
              <p className="card__text">Агрегированные показатели из GET /api/admin/stats.</p>
            </div>

            {statsError ? (
              <div className="alert alert--error" role="alert" data-testid="admin-stats-error">
                <AlertTriangle size={18} aria-hidden="true" />
                <div className="alert__body">
                  <span>{statsError}</span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setStatsReloadKey((key) => key + 1)}
                    data-testid="admin-stats-retry"
                  >
                    <RotateCcw size={16} aria-hidden="true" />
                    <span>Повторить</span>
                  </button>
                </div>
              </div>
            ) : null}

            {statsLoading && !stats ? (
              <div className="loading-block" role="status" data-testid="admin-stats-loading">
                <span className="spinner" aria-hidden="true" />
                <span>Загружаем статистику…</span>
              </div>
            ) : null}

            {stats ? (
              <>
                <div className="stat-grid" data-testid="admin-stats" aria-busy={statsLoading}>
                  <article className="stat-card" data-testid="admin-stat-users">
                    <span className="stat-card__icon" aria-hidden="true">
                      <UserRound size={22} />
                    </span>
                    <span className="stat-card__value">{stats.users_total}</span>
                    <span className="stat-card__label">Пользователей</span>
                  </article>
                  <article className="stat-card" data-testid="admin-stat-workouts">
                    <span className="stat-card__icon" aria-hidden="true">
                      <Dumbbell size={22} />
                    </span>
                    <span className="stat-card__value">{stats.workouts_total}</span>
                    <span className="stat-card__label">Тренировок</span>
                  </article>
                  <article className="stat-card" data-testid="admin-stat-exercises">
                    <span className="stat-card__icon" aria-hidden="true">
                      <ListChecks size={22} />
                    </span>
                    <span className="stat-card__value">{stats.exercises_total}</span>
                    <span className="stat-card__label">Упражнений</span>
                  </article>
                  <article className="stat-card" data-testid="admin-stat-feedback">
                    <span className="stat-card__icon" aria-hidden="true">
                      <ClipboardList size={22} />
                    </span>
                    <span className="stat-card__value">{stats.feedback_total}</span>
                    <span className="stat-card__label">Оценок feedback</span>
                  </article>
                  <article className="stat-card" data-testid="admin-stat-active-settings">
                    <span className="stat-card__icon" aria-hidden="true">
                      <SlidersHorizontal size={22} />
                    </span>
                    <span className="stat-card__value">{stats.active_settings ?? "—"}</span>
                    <span className="stat-card__label">Активных профилей весов</span>
                  </article>
                </div>
                {stats.active_settings !== undefined && stats.active_settings !== 1 ? (
                  <div className="alert alert--warning" role="alert" data-testid="admin-stats-settings-warning">
                    <AlertTriangle size={18} aria-hidden="true" />
                    <span>
                      Ожидается ровно один активный профиль весов, сейчас: {stats.active_settings}.
                      Проверьте раздел «Веса модели».
                    </span>
                  </div>
                ) : null}
                <div className="form-inline-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setStatsReloadKey((key) => key + 1)}
                    disabled={statsLoading}
                    data-testid="admin-stats-refresh"
                  >
                    <RotateCcw size={18} aria-hidden="true" />
                    <span>{statsLoading ? "Обновляем…" : "Обновить статистику"}</span>
                  </button>
                </div>
              </>
            ) : null}
          </section>
        ) : null}

        {activeTab === "injuries" ? (
          <SimpleReferenceManager
            testIdPrefix="admin-injury"
            title="Медицинские ограничения"
            description="Справочник ограничений (injuries) и связанных флагов упражнений (например, Spine_Load). Используется в анкете, профиле и SafetyFilter."
            itemLabel="ограничение"
            emptyText="Ограничений пока нет — добавьте первое."
            token={authToken}
            load={loadInjuries}
            create={(input, authTokenValue) => api.createInjury(input, authTokenValue)}
            update={(id, input, authTokenValue) => api.updateInjury(id, input, authTokenValue)}
            remove={(id, authTokenValue) => api.deleteInjury(id, authTokenValue)}
            onUnauthorized={logout}
            onChanged={handleChanged}
          />
        ) : null}

        {activeTab === "equipment" ? (
          <SimpleReferenceManager
            testIdPrefix="admin-equipment"
            title="Инвентарь"
            description="Справочник единиц инвентаря (equipment) для фильтрации упражнений и профиля пользователя. Инвентарь, используемый в упражнениях или профилях, удалить нельзя — backend вернёт 409."
            itemLabel="единицу инвентаря"
            emptyText="Инвентарь не добавлен."
            token={authToken}
            load={loadEquipment}
            create={(input, authTokenValue) => api.createEquipment(input, authTokenValue)}
            update={(id, input, authTokenValue) => api.updateEquipment(id, input, authTokenValue)}
            remove={(id, authTokenValue) => api.deleteEquipment(id, authTokenValue)}
            onUnauthorized={logout}
            onChanged={handleChanged}
          />
        ) : null}

        {activeTab === "words" ? (
          <DifficultyWordsManager token={authToken} onUnauthorized={logout} onChanged={handleChanged} />
        ) : null}

        {activeTab === "settings" ? (
          <SettingsManager token={authToken} onUnauthorized={logout} onChanged={handleChanged} />
        ) : null}

        {activeTab === "users" ? (
          <UsersManager token={authToken} onUnauthorized={logout} onChanged={handleChanged} />
        ) : null}

        {activeTab === "exercises" ? (
          <ExercisesManager token={authToken} onUnauthorized={logout} />
        ) : null}

        {activeTab === "audit" ? (
          <AuditLogPanel token={authToken} onUnauthorized={logout} />
        ) : null}
      </div>
    </div>
  );
}
