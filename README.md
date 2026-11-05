# AI Coach Web

Веб-клиент AI-фитнес-ассистента на Next.js (App Router, TypeScript).
На этапе ЛР4 это минимальный каркас: одна страница, Docker-образ и CI.

## Структура

| Путь | Назначение |
| ---- | ---------- |
| `src/app/` | страницы и layout Next.js |
| `public/` | статические файлы |
| `docs/infra.md` | инфраструктура, Docker, CI/CD |
| `.github/workflows/ci.yml` | CI: lint и build |
| `Dockerfile` | standalone-образ Next.js |

## Локальный запуск

```powershell
cd "D:\Code\BSU\P4MI\Lab1\AI-Coach-web"
npm install
npm run dev
```

Приложение: `http://localhost:3000`.

Переменная окружения:

```text
NEXT_PUBLIC_API_URL=http://localhost:8000
```

## Сборка и Docker

```powershell
npm run build
docker build -t ai-coach-web:local .
```

## CI

`ci.yml` выполняет `npm ci`, `npm run lint` и `npm run build` на Node.js 22.

## Документация

- инфраструктура: [`docs/infra.md`](docs/infra.md);
- отчёт по ЛР4: `../AI-Coach.wiki/Лабораторная-4.md`.
