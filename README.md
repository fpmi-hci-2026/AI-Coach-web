# AI Coach Web

[![CI](https://github.com/fpmi-hci-2026/AI-Coach-web/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/fpmi-hci-2026/AI-Coach-web/actions/workflows/ci.yml)
[![E2E](https://github.com/fpmi-hci-2026/AI-Coach-web/actions/workflows/e2e.yml/badge.svg?branch=master)](https://github.com/fpmi-hci-2026/AI-Coach-web/actions/workflows/e2e.yml)

Веб-клиент AI-фитнес-ассистента на Next.js (App Router, TypeScript, React 19).
Состояние после ЛР8–ЛР9: полностью реализованы все пользовательские и административные экраны,
адаптивная вёрстка 320–1920 px, доступность, восстановление пароля, страница ИИ-помощника (MCP),
логотип/favicon, а также инфраструктура автоматизированного тестирования (Playwright E2E/API/visual/a11y,
k6 smoke, E2E CI).

## Что реализовано

- дизайн-токены и базовые стили (`src/app/globals.css`, `docs/design-system.md`), шрифт Inter
  Variable, исправленный контраст зелёного `#15803D` на белом (5,02:1);
- API-клиент по замороженному контракту `openapi/openapi.yaml` (`src/lib/api/client.ts`,
  `types.ts`) — 31 путь / 44 операции backend;
- регистрация, вход, восстановление сессии по JWT, выход, частичное обновление профиля
  (`AuthProvider`, `/login`, `/register`, `/profile`);
- восстановление пароля: `/forgot-password` (`POST /api/users/password-reset`, всегда 202) и
  `/reset-password` (`POST /api/users/password-reset/confirm`, токен из query `?token=`);
- защищённые маршруты (`ProtectedRoute` / `ProtectedShell`), роли `user`/`admin`, экран 403 при
  прямом открытии `/admin` не-администратором;
- каталог упражнений: поиск, фильтры (мышцы, инвентарь, уровень, тип), пагинация `skip/limit` по
  `Content-Range`, состояния загрузки/ошибки/пустого списка;
- генератор тренировки `/generator`: анкета (целевые мышцы 1–8, длительность 30–120, уровень,
  режимы инвентаря/ограничений), генерация `POST /api/workouts/generate`, семантика
  «из профиля (`null`) / явный `[]` / ручной выбор», план и заминка с `workout_item_id`, `xai`,
  `safety_verified`, сводка безопасности `safety`, модалка XAI «Почему рекомендовано?»,
  сохранение `workout_id` в `localStorage` и ссылка на выполнение;
- выполнение тренировки `/workout/[workoutId]`: загрузка `GET /api/workouts/{id}`, слоты,
  таймер отдыха (старт/пауза/сброс), оценка 1–10 (`POST /api/workouts/feedback`), пропуск
  `rating=-1`, замена упражнения `POST /api/workouts/items/{id}/replace` с обработкой 409,
  завершение и переход в историю;
- история тренировок `/history`: `GET /api/workouts/history` (пагинация по `Content-Range`),
  `GET /api/workouts/stats?period_days=`, карточки с раскрытием деталей, оценённые/пропущенные
  упражнения, состояния загрузки/ошибки/пустого списка;
- профиль `/profile`: просмотр `/api/users/me`, частичное обновление
  `PUT /api/users/me/profile` (в тело попадают только изменённые поля; `[]` очищает список);
- администрирование `/admin` (только `role=admin`): обзор `GET /api/admin/stats`, CRUD
  `/api/admin/injuries`, `/api/admin/equipment`, `/api/admin/difficulty-words`,
  `/api/admin/settings` (инвариант «ровно один активный профиль», обработка 409),
  пользователи и смена роли, упражнения (список/карточка с `features`), аудит
  `GET /api/admin/audit-log` с фильтрами и пагинацией; повторное удаление/404 и конфликты 409
  показываются в UI;
- ИИ-помощник `/assistant`: инструкции по MCP-серверу backend (stdio/streamable-http, Docker,
  MCP Inspector, примеры запросов, 4 tool / 3 resource / 3 prompt, ограничения безопасности);
  внешний LLM API-ключ не требуется;
- адаптивная оболочка: фиксированная нижняя навигация на мобильных (< 1024 px, 5 пунктов),
  горизонтальная навигация в шапке на десктопе, ссылка на админку для администратора,
  skip-link, `focus-visible`, `prefers-reduced-motion`, тач-цели ≥ 44 px, `env(safe-area-inset-*)`,
  отсутствие горизонтального скролла на ширинах 320–1920 px;
- логотип `public/logo.svg`, `public/favicon.ico`, `public/apple-touch-icon.png`,
  `public/icon-192.png`, `public/icon-512.png`, подключение через `metadata.icons` в
  `src/app/layout.tsx`;
- модульные тесты Vitest на API-клиент, валидацию, преобразования и метки; стабильные
  `data-testid` описаны в [`docs/test-ids.md`](docs/test-ids.md) для E2E-тестов;
- E2E-тесты ЛР9 в [`e2e/`](e2e/README.md): Playwright + TypeScript + POM, 23 API-теста,
  83 UI-теста (Chromium + Firefox, 1440×900 и 375×812), визуальная регрессия, axe-доступность,
  k6 smoke и workflow `e2e.yml`.

## Структура

| Путь | Назначение |
| ---- | ---------- |
| `src/app/` | маршруты Next.js: `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/catalog`, `/generator`, `/workout/[workoutId]`, `/history`, `/profile`, `/admin`, `/assistant` |
| `src/components/` | AuthProvider, ProtectedRoute/ProtectedShell, AppShell, Logo, SafetyPanel, формы и экраны по разделам (`auth`, `catalog`, `generator`, `workout`, `history`, `profile`, `admin`, `assistant`) |
| `src/lib/api/` | типизированный API-клиент и типы контракта |
| `src/lib/*.ts` | чистая логика: валидация, генератор, тренировки/таймер/feedback, профиль, история, админка, форматирование |
| `src/lib/auth/` | хранение JWT и сообщения об ошибках авторизации/сброса пароля |
| `public/` | `logo.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` |
| `docs/design-system.md` | дизайн-токены, контраст, доступность |
| `docs/test-ids.md` | перечень `data-testid` и E2E-сценариев |
| `docs/defects/` | отчёты о дефектах BUG-01…BUG-04 (red → green) |
| `docs/infra.md` | Docker, CI/CD, SonarQube, деплой |
| `e2e/` | Playwright-проект ЛР9: `pages/`, `fixtures/`, `utils/`, `tests/`, `k6/`, `docker-compose.e2e.yml`, [`README.md`](e2e/README.md) |
| `.github/workflows/ci.yml` | CI: типы, линтер, тесты с покрытием → SonarQube (если заданы секреты) → сборка |
| `.github/workflows/e2e.yml` | E2E CI: Docker-стек (PostgreSQL + API + web), k6, Playwright, HTML/JUnit/артефакты |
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

Без запущенного backend формы покажут понятную ошибку подключения, а экраны — состояние ошибки
с кнопкой «Повторить загрузку». Для локальной проверки поднимается backend из `AI-Coach-backend`
(PostgreSQL + миграции + seed + импорт датасета).

## Проверки

```powershell
npm run typecheck
npm run lint
npm run test
npm run test:coverage
npm run build
```

Покрытие считается по критичным модулям `src/lib/**` (порог 60 % в `vitest.config.ts`), отчёт
сохраняется в `coverage/lcov.info`. Фактический результат после ЛР9: **93 теста**, покрытие
**98,94 %** (statements / lines, 97,90 % ветвей), typecheck, lint и build проходят.

E2E-тесты (после `docker compose -f e2e/docker-compose.e2e.yml up -d --build --wait`):

```powershell
npm run e2e:install          # зависимости e2e/ (один раз)
npm run e2e:browsers         # Chromium + Firefox (один раз)
npm run e2e                  # все проекты: setup + API + desktop/mobile Chromium/Firefox
npm run e2e:api              # только API-тесты
npm run e2e:chromium         # desktop + mobile в Chromium
npm run e2e:visual           # визуальная регрессия
npm run e2e:a11y             # доступность (axe)
```

Подробности: [`e2e/README.md`](e2e/README.md). Результат локального полного прогона (retries=0):
**190 исполнений** (23 API + 166 UI + 1 setup), 0 failed, 0 skipped, 0 flaky; k6 smoke:
7446 запросов, p95 12,46 мс, 0 % ошибок. Отчёт ЛР9 — в
[`AI-Coach.wiki/lr9/README.md`](https://github.com/fpmi-hci-2026/AI-Coach.wiki/blob/master/lr9/README.md).

## Проверено вручную/интеграционно (ЛР8)

- 122 проверки реального REST API на локальном backend (PostgreSQL 16): регистрация/вход/me,
  частичное обновление профиля, генерация (профиль/`null`/`[]`), детали, оценка/пропуск/замена,
  история/статистика/пагинация, сброс пароля (dev-токен из лога), CRUD админки, инвариант весов,
  роли, упражнения, аудит, CORS;
- 66 UI-проверок в headless Chrome: вход, генератор, XAI-модалка, выполнение (таймер, оценка,
  пропуск, замена, завершение), история, профиль, восстановление пароля, админка (вкладки,
  создание/удаление ограничения, карточка упражнения), 403 для не-админа, отсутствие JS-ошибок;
- отсутствие горизонтального скролла на 320–1920 px для ключевых экранов; фиксированная нижняя
  навигация и липкая шапка на мобильных, тач-цели ≥ 44 px.

Ограничение: доставка писем для сброса пароля в учебном проекте не настроена — API не возвращает
токен; в локальном/dev-запуске backend токен пишется в лог, в production запись в лог отключена.
SonarQube quality gate в CI не подтверждён (секреты `SONAR_TOKEN` / `SONAR_HOST_URL` не заданы,
шаг сканирования пропускается).

## CI

`ci.yml` запускается на push в `master`, `main`, `develop`, `lab*`, `feature/**`
и на pull request в `master`/`main`/`develop`:

1. `quality` — `npm ci`, `typecheck`, `lint`, `test:coverage`, публикация артефакта `coverage`;
2. `sonar` — `needs: quality`; скачивает покрытие и при наличии секретов `SONAR_TOKEN` и `SONAR_HOST_URL`
   запускает `SonarSource/sonarqube-scan-action@v5` с `sonar.qualitygate.wait=true`;
   без секретов выводит предупреждение и пропускает сканирование (quality gate не подтверждён);
3. `build` — `needs: [quality, sonar]`; `npm ci`, `npm run build` (только после успешного `quality` и `sonar`).

`e2e.yml` (workflow **E2E**) запускается на те же события и `workflow_dispatch`: поднимает
`e2e/docker-compose.e2e.yml` (PostgreSQL 16 + backend + web), устанавливает Chromium и Firefox,
выполняет k6 smoke и `npx playwright test` (retries=1 в CI), публикует `playwright-report`,
`test-results/junit.xml|results.json`, артефакты падений (screenshot/trace/video) и результаты k6.
При первом push с visual-тестами Linux-эталоны генерируются и коммитятся шагом workflow; ручное
обновление — `workflow_dispatch` с `update_snapshots=true`. Sonar-скан в `e2e.yml` не выполняется.

## Документация

- дизайн-система: [`docs/design-system.md`](docs/design-system.md);
- test id и сценарии E2E: [`docs/test-ids.md`](docs/test-ids.md);
- отчёты о дефектах: [`docs/defects/`](docs/defects/BUG-01.md);
- E2E-проект: [`e2e/README.md`](e2e/README.md);
- инфраструктура: [`docs/infra.md`](docs/infra.md);
- контракт API: `../AI-Coach-backend/openapi/openapi.yaml`;
- отчёты ЛР: [`AI-Coach.wiki`](https://github.com/fpmi-hci-2026/AI-Coach.wiki/tree/master/) (ЛР9 — [`AI-Coach.wiki/lr9/README.md`](https://github.com/fpmi-hci-2026/AI-Coach.wiki/blob/master/lr9/README.md)).
