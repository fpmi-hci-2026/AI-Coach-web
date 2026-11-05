# Инфраструктура AI Coach Web

Документ описывает сборку, контейнер и CI веб-клиента. Относится к
заданию 6 лабораторной работы №4.

## Состав

| Путь | Назначение |
| ---- | ---------- |
| `src/app/` | приложение Next.js |
| `Dockerfile` | standalone-образ |
| `.github/workflows/ci.yml` | CI: lint, build, SonarQube |
| `sonar-project.properties` | настройки SonarQube для project key `ai-coach-web` |

## Локальный запуск

```powershell
cd "D:\Code\BSU\P4MI\Lab1\AI-Coach-web"
npm install
npm run dev
```

## Docker

```powershell
docker build -t ai-coach-web:local .
docker run --rm -p 3000:3000 ai-coach-web:local
```

`next.config.mjs` включает `output: "standalone"`, поэтому в образ
копируется только standalone-сервер и статика.

## CI

`ci.yml` запускается на push в `main`, `develop`, `lab*`, `feature/**`
и на pull request в `main`/`develop`.

| Job | Шаг | Команда |
| --- | --- | ------- |
| `build` | установка | `npm ci` |
| `build` | линтер | `npm run lint` |
| `build` | сборка | `npm run build` |
| `sonar` | сканирование | `SonarSource/sonarqube-scan-action@v5` после `build` |

### SonarQube

Для job `sonar` нужны секреты репозитория `SONAR_TOKEN` и
`SONAR_HOST_URL`. Сканирование выполняется действием
`SonarSource/sonarqube-scan-action@v5`, ожидание quality gate включено
через `sonar.qualitygate.wait=true`. Ожидаемое состояние после создания
репозитория и добавления секретов — `SonarQube: Passed`.

## Деплой на Vercel

1. Импортировать репозиторий в Vercel.
2. Framework preset: Next.js.
3. Переменная `NEXT_PUBLIC_API_URL` — публичный адрес бэкенда.

Пошаговое развертывание на бесплатных платформах описано в разделе
«Деплой на Vercel» настоящего документа.
