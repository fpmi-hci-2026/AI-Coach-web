"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import {
  Bot,
  CalendarClock,
  Dumbbell,
  LogOut,
  Search,
  Settings,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BrandMark } from "@/components/Logo";

interface NavItem {
  href: string;
  label: string;
  testId: string;
  icon: typeof Search;
}

const PRIMARY_NAV: NavItem[] = [
  { href: "/catalog", label: "Каталог", testId: "catalog", icon: Search },
  { href: "/generator", label: "Генератор", testId: "generator", icon: Dumbbell },
  { href: "/history", label: "История", testId: "history", icon: CalendarClock },
  { href: "/profile", label: "Профиль", testId: "profile", icon: UserRound },
  { href: "/assistant", label: "ИИ-помощник", testId: "assistant", icon: Bot },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Перейти к основному содержимому
      </a>

      <header className="app-header">
        <div className="app-header__inner">
          <Link prefetch={false} href="/catalog" className="brand" aria-label="AI Coach — на главную каталога">
            <span className="brand__icon" aria-hidden="true">
              <BrandMark size={34} />
            </span>
            <span className="brand__text">AI Coach</span>
          </Link>

          <nav className="desktop-nav" aria-label="Основная навигация">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <Link prefetch={false}
                  key={item.href}
                  href={item.href}
                  className={`nav-link${isActive(item.href) ? " nav-link--active" : ""}`}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  data-testid={`desktop-nav-${item.testId}`}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            {user?.role === "admin" ? (
              <Link prefetch={false}
                href="/admin"
                className={`nav-link${isActive("/admin") ? " nav-link--active" : ""}`}
                aria-current={isActive("/admin") ? "page" : undefined}
                data-testid="desktop-nav-admin"
              >
                <Settings size={18} aria-hidden="true" />
                <span>Админ</span>
              </Link>
            ) : null}
          </nav>

          <div className="app-header__user">
            {user?.role === "admin" ? (
              <Link prefetch={false}
                href="/admin"
                className={`icon-link admin-header-link${isActive("/admin") ? " icon-link--active" : ""}`}
                aria-label="Администрирование"
                aria-current={isActive("/admin") ? "page" : undefined}
                data-testid="header-admin-link"
              >
                <Settings size={20} aria-hidden="true" />
              </Link>
            ) : null}
            <span className="user-chip" data-testid="current-user">
              <UserRound size={16} aria-hidden="true" />
              <span className="user-chip__name">{user?.name ?? "Пользователь"}</span>
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleLogout}
              data-testid="logout-button"
            >
              <LogOut size={16} aria-hidden="true" />
              <span>Выйти</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className="app-main" tabIndex={-1}>
        {children}
      </main>

      <nav className="mobile-nav" aria-label="Мобильная навигация">
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <Link prefetch={false}
              key={item.href}
              href={item.href}
              className={`mobile-nav__link${isActive(item.href) ? " mobile-nav__link--active" : ""}`}
              aria-current={isActive(item.href) ? "page" : undefined}
              data-testid={`mobile-nav-${item.testId}`}
            >
              <Icon size={22} aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
