"use client";

import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import type { UserRole } from "@/lib/api/types";

export function ProtectedShell({
  children,
  role,
}: {
  children: ReactNode;
  role?: UserRole;
}) {
  return (
    <ProtectedRoute role={role}>
      <AppShell>{children}</AppShell>
    </ProtectedRoute>
  );
}
