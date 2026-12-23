import type { Metadata } from "next";
import { AssistantView } from "@/components/assistant/AssistantView";
import { ProtectedShell } from "@/components/ProtectedShell";

export const metadata: Metadata = {
  title: "ИИ-помощник",
};

export default function AssistantPage() {
  return (
    <ProtectedShell>
      <AssistantView />
    </ProtectedShell>
  );
}
