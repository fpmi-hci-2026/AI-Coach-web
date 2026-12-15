import type { Metadata } from "next";
import { PlaceholderScreen } from "@/components/PlaceholderScreen";
import { ProtectedShell } from "@/components/ProtectedShell";

export const metadata: Metadata = {
  title: "Администрирование",
};

export default function AdminPage() {
  return (
    <ProtectedShell role="admin">
      <PlaceholderScreen
        title="Панель администратора"
        description="Управление справочниками, весами рекомендательной модели и пользователями."
        planned={[
          "Справочник медицинских ограничений и слов сложности",
          "Профили весов рекомендательной модели",
          "Пользователи, каталог упражнений, журнал аудита и статистика",
        ]}
      />
    </ProtectedShell>
  );
}
