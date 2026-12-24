"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import type { UserRole } from "@/lib/api/types";

interface ProtectedRouteProps {
  children: ReactNode;
  role?: UserRole;
}

export function ProtectedRoute({ children, role }: ProtectedRouteProps) {
  const { user, ready } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (ready && !user) {
      const next = pathname && pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : "";
      router.replace(`/login${next}`);
    }
  }, [ready, user, pathname, router]);

  if (!ready) {
    return (
      <div className="page-state" role="status" data-testid="auth-loading">
        <span className="spinner" aria-hidden="true" />
        <p>Проверяем сессию…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-state" role="status" data-testid="auth-redirect">
        <p>Перенаправляем на страницу входа…</p>
      </div>
    );
  }

  if (role && user.role !== role) {
    return (
      <main className="page-state" role="alert" data-testid="auth-forbidden">
        <ShieldAlert size={40} aria-hidden="true" />
        <h1>Доступ запрещён (403)</h1>
        <p>
          Этот раздел доступен только пользователям с ролью «{role}». Ваша текущая роль — «
          {user.role}».
        </p>
        <Link prefetch={false} href="/catalog" className="btn btn-primary" data-testid="forbidden-home-link">
          Вернуться в каталог
        </Link>
      </main>
    );
  }

  return <>{children}</>;
}
