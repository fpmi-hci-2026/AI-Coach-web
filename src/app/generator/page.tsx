import type { Metadata } from "next";
import { PlaceholderScreen } from "@/components/PlaceholderScreen";
import { ProtectedShell } from "@/components/ProtectedShell";

export const metadata: Metadata = {
  title: "Генератор плана",
};

export default function GeneratorPage() {
  return (
    <ProtectedShell>
      <PlaceholderScreen
        title="Генератор тренировки"
        description="Анкета параметров и сборка безопасного плана тренировки на основе рекомендаций ИИ."
        planned={[
          "Выбор целевых мышц, длительности, уровня подготовки, инвентаря и ограничений",
          "Загрузка справочников из /api/workouts/form-data",
          "Генерация плана через /api/workouts/generate с объяснением рекомендаций",
          "Сохранение плана в историю тренировок",
        ]}
      />
    </ProtectedShell>
  );
}
