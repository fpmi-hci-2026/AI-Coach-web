import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Coach",
  description: "Веб-клиент AI-фитнес-ассистента",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
