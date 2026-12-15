import type { Metadata } from "next";
import { PlaceholderScreen } from "@/components/PlaceholderScreen";
import { ProtectedShell } from "@/components/ProtectedShell";

export const metadata: Metadata = {
  title: "История тренировок",
};

export default function HistoryPage() {
  return (
    <ProtectedShell>
      <PlaceholderScreen
        title="История тренировок"
        description="Список сохранённых планов и агрегированная статистика пользователя."
        planned={[
          "История тренировок с пагинацией через /api/workouts/history",
          "Раскрытие состава плана и отметок о пропущенных упражнениях",
          "Сводная статистика за период через /api/workouts/stats",
        ]}
      />
    </ProtectedShell>
  );
}
