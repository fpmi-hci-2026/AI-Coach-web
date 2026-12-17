# AI Coach Web

Веб-клиент AI-фитнес-ассистента на Next.js (App Router, TypeScript, React 19).

## Что уже реализовано

- дизайн-токены и базовые стили (`src/app/globals.css`, `docs/design-system.md`),
  шрифт Inter Variable, исправленный контраст зелёного `#15803D` на белом (5,02:1);
- API-клиент по контракту `openapi/openapi.yaml` (`src/lib/api/client.ts`, `types.ts`);
- регистрация, вход, восстановление сессии по JWT, выход
  (`src/components/AuthProvider.tsx`, `src/app/login`, `src/app/register`);
- защищённые маршруты (`ProtectedRoute` / `ProtectedShell`), роли `user`/`admin`;
- каталог упражнений: поиск, фильтры (мышцы, инвентарь, уровень, тип), пагинация
  `skip/limit` по `Content-Range`, состояния загрузки/ошибки/пустого списка,
  `data-testid` и ARIA (`src/app/catalog`, `src/components/catalog/CatalogView.tsx`);
- каркасы экранов генератора, истории, профиля и админки (честные заглушки
  «раздел в разработке»);
- лендинг, адаптивная оболочка с фиксированной шапкой и нижней мобильной
  навигацией, skip-link, focus-visible, reduced-motion;
- модульные тесты Vitest для API-клиента, валидации, меток и авторизации.

## Структура

| Путь | Назначение |
| ---- | ---------- |
| `src/app/` | маршруты Next.js: `/`, `/login`, `/register`, `/catalog`, `/generator`, `/history`, `/profile`, `/admin` |
| `src/components/` | AuthProvider, ProtectedRoute/ProtectedShell, AppShell, формы, каталог |
| `src/lib/api/` | типизированный API-клиент и типы контракта |
| `src/lib/auth/` | хранение JWT и сообщения об ошибках авторизации |
| `src/lib/validation.ts` | валидация форм входа и регистрации |
| `docs/design-system.md` | дизайн-токены, контраст, доступность |
| `docs/infra.md` | Docker, CI/CD, SonarQube, деплой |
| `.github/workflows/ci.yml` | CI: типы, линтер, тесты с покрытием → SonarQube quality gate → сборка |
| `Dockerfile` | standalone-образ Next.js |

## Локальный запуск

```powershell
npm install
npm run dev
```

Приложение: `http://localhost:3000`.

Переменная окружения (см. `.env.example`):

```text
NEXT_PUBLIC_API_URL=http://localhost:8000
```

Без запущенного backend формы покажут понятную ошибку подключения, а каталог —
состояние ошибки с кнопкой «Повторить загрузку».

## Проверки

```powershell
npm run typecheck
npm run lint
npm run test
npm run test:coverage
npm run build
```

Покрытие считается по критичным модулям `src/lib/**` (порог 60 % в
`vitest.config.ts`), отчёт сохраняется в `coverage/lcov.info`.

## Сборка и Docker

```powershell
npm run build
docker build -t ai-coach-web:local .
```

## CI

`ci.yml` запускается на push в `master`, `main`, `develop`, `lab*`, `feature/**`
и на pull request в `master`/`main`/`develop`:

1. `quality` — `npm ci`, `typecheck`, `lint`, `test:coverage`, публикация артефакта `coverage`;
2. `sonar` — `needs: quality`; скачивает покрытие и при наличии секретов `SONAR_TOKEN` и `SONAR_HOST_URL`
   запускает `SonarSource/sonarqube-scan-action@v5` с `sonar.qualitygate.wait=true`;
   без секретов выводит явное предупреждение и пропускает сканирование (quality gate не подтверждён);
3. `build` — `needs: [quality, sonar]`; `npm ci`, `npm run build` (только после успешного `quality` и `sonar`).

## Документация

- дизайн-система: [`docs/design-system.md`](docs/design-system.md);
- инфраструктура: [`docs/infra.md`](docs/infra.md);
- отчёт по ЛР4: `../AI-Coach.wiki/Лабораторная-4.md`;
- wiki ЛР6–ЛР9: `../AI-Coach.wiki/Home.md`.
