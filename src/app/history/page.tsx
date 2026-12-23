import type { Metadata } from "next";
import { HistoryView } from "@/components/history/HistoryView";
import { ProtectedShell } from "@/components/ProtectedShell";

export const metadata: Metadata = {
  title: "История тренировок",
};

export default function HistoryPage() {
  return (
    <ProtectedShell>
      <HistoryView />
    </ProtectedShell>
  );
}
