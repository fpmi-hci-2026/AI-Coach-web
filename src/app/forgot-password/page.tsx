import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Восстановление доступа",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
