# Инфраструктура AI Coach Web

Документ описывает сборку, контейнер и CI веб-клиента. Изначально относился к
заданию 6 ЛР4; обновлён в рамках ЛР7 под фактические ветки и порядок
проверок.

## Состав

| Путь | Назначение |
| ---- | ---------- |
| `src/app/` | приложение Next.js |
| `src/lib/` | API-клиент, валидация, хранение токена |
| `vitest.config.ts` | конфигурация модульных тестов и покрытия |
| `Dockerfile` | standalone-образ |
| `.github/workflows/ci.yml` | CI: типы/линтер/тесты → SonarQube → сборка |
| `sonar-project.properties` | настройки SonarQube для project key `ai-coach-web` |

## Локальный запуск

```powershell
npm ci
npm run dev
```

Проверки перед push:

```powershell
npm run typecheck
npm run lint
npm run test:coverage
npm run build
```

## Docker

```powershell
docker build -t ai-coach-web:local .
docker run --rm -p 3000:3000 ai-coach-web:local
```

`next.config.mjs` включает `output: "standalone"`, поэтому в образ
копируется только standalone-сервер и статика.

## CI

`ci.yml` запускается на push в `master`, `main`, `develop`, `lab*`, `feature/**`
и на pull request в `master`/`main`/`develop`, а также вручную (`workflow_dispatch`).

| Job | needs | Шаг | Команда |
| --- | ----- | --- | ------- |
| `quality` | — | установка | `npm ci` |
| `quality` | — | проверка типов | `npm run typecheck` |
| `quality` | — | линтер | `npm run lint` |
| `quality` | — | тесты с покрытием | `npm run test:coverage` |
| `quality` | — | артефакт `coverage/` | `actions/upload-artifact@v4` |
| `sonar` | `quality` | скачивание `coverage/` | `actions/download-artifact@v4` |
| `sonar` | `quality` | сканирование и quality gate | `SonarSource/sonarqube-scan-action@v5`, `sonar.qualitygate.wait=true` |
| `build` | `quality`, `sonar` | установка и сборка | `npm ci`, `npm run build` |

Порядок гарантирует, что SonarQube и сборка не запускаются при падении тестов,
линтера или проверки типов, а сборка не запускается при падении SonarQube
quality gate. `sonar.javascript.lcov.reportPaths=coverage/lcov.info`
совпадает с путём отчёта Vitest.

### SonarQube

Для job `sonar` нужны секреты репозитория `SONAR_TOKEN` и `SONAR_HOST_URL`.
Шаг проверки секретов выставляет `enabled=true`, только если оба значения заданы;
тогда выполняется `SonarSource/sonarqube-scan-action@v5` с
`sonar.qualitygate.wait=true`. Если секреты не заданы, job выводит явное
предупреждение `::warning::` и сканирование пропускается — quality gate при этом
**не считается подтверждённым**. Фактический прогон SonarQube в облаке
подтверждается ссылкой на Actions после добавления секретов.

## Деплой на Vercel

1. Импортировать репозиторий в Vercel.
2. Framework preset: Next.js.
3. Переменная `NEXT_PUBLIC_API_URL` — публичный адрес бэкенда.
