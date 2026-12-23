import type { Metadata } from "next";
import { GeneratorView } from "@/components/generator/GeneratorView";
import { ProtectedShell } from "@/components/ProtectedShell";

export const metadata: Metadata = {
  title: "Генератор тренировки",
};

export default function GeneratorPage() {
  return (
    <ProtectedShell>
      <GeneratorView />
    </ProtectedShell>
  );
}
