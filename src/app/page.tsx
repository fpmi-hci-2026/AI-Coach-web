export default function Home() {
  return (
    <main className="page">
      <h1>AI Coach</h1>
      <p>Веб-клиент AI-фитнес-ассистента. Каркас лабораторной работы №4.</p>
      <p className="hint">
        Следующий шаг — подключение к API:{" "}
        <code>{process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"}</code>
      </p>
    </main>
  );
}
