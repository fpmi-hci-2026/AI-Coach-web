import type { Metadata } from "next";
import { PlaceholderScreen } from "@/components/PlaceholderScreen";
import { ProtectedShell } from "@/components/ProtectedShell";

export const metadata: Metadata = {
  title: "Профиль",
};

export default function ProfilePage() {
  return (
    <ProtectedShell>
      <PlaceholderScreen
        title="Мой профиль"
        description="Данные учётной записи и персональные параметры тренировок."
        planned={[
          "Отображение имени, e-mail и роли из /api/users/me",
          "Настройка уровня подготовки, инвентаря и медицинских ограничений",
          "Выход из учётной записи и управление сессией",
        ]}
      />
    </ProtectedShell>
  );
}
