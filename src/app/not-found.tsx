import Link from "next/link";
import { SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <main className="page-state" id="main-content">
      <SearchX size={40} aria-hidden="true" />
      <h1>Страница не найдена</h1>
      <p>Возможно, адрес введён с опечаткой или страница была перемещена.</p>
      <Link prefetch={false} href="/" className="btn btn-primary">
        На главную
      </Link>
    </main>
  );
}
