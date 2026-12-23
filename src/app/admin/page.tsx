import type { Metadata } from "next";
import { AdminView } from "@/components/admin/AdminView";
import { ProtectedShell } from "@/components/ProtectedShell";

export const metadata: Metadata = {
  title: "Администрирование",
};

export default function AdminPage() {
  return (
    <ProtectedShell role="admin">
      <AdminView />
    </ProtectedShell>
  );
}
