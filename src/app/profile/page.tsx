import type { Metadata } from "next";
import { ProtectedShell } from "@/components/ProtectedShell";
import { ProfileView } from "@/components/profile/ProfileView";

export const metadata: Metadata = {
  title: "Профиль",
};

export default function ProfilePage() {
  return (
    <ProtectedShell>
      <ProfileView />
    </ProtectedShell>
  );
}
