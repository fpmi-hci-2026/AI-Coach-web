# E2E-тесты AI Coach Web (ЛР9)

Автоматизированное тестирование веб-приложения AI Coach: UI E2E, API-тесты, визуальная регрессия,
доступность (axe-core), нагрузочный smoke (k6) и CI-пайплайн с полным Docker-стеком.

## 1. Стек

| Компонент | Назначение |
| --- | --- |
| [Playwright Test](https://playwright.dev/) + TypeScript | UI E2E, API-тесты через `request`, визуальная регрессия, отчёты |
| `@axe-core/playwright` | Автоматическая проверка доступности WCAG 2.0/2.1 A/AA |
| Pattern Object Model (POM) | `pages/` — действия и чтение состояния, `tests/` — только assertions |
| k6 (Docker-образ `grafana/k6`) | Нагрузочный smoke `GET /health`, `GET /api/exercises`, `GET /api/workouts/form-data` |
| Docker Compose | Изолированный стек для прогона: PostgreSQL 16 + FastAPI backend + Next.js web |
| GitHub Actions | `e2e.yml`: стек, браузеры, k6, Playwright, публикация отчётов и артефактов |

## 2. Структура

```text
e2e/
├── docker-compose.e2e.yml     # PostgreSQL + backend API (:8000) + web (:3000) для E2E
├── playwright.config.ts       # проекты setup/api/desktop-*/mobile-*, retries, reporters
├── .env.example               # шаблон локального окружения (реальный .env не коммитится)
├── fixtures/
│   └── test.ts                # фикстуры: api, user, adminToken, loginAs
├── pages/                     # Page Objects (без assertions)
│   ├── base.page.ts
│   ├── app-shell.page.ts
│   ├── login.page.ts, register.page.ts, catalog.page.ts
│   ├── generator.page.ts, workout.page.ts
│   ├── history.page.ts, profile.page.ts, admin.page.ts
├── utils/
│   ├── env.ts                 # профили local/ci, .env, пути storageState
│   ├── data.ts                # уникальные данные, тестовые payload'ы
│   ├── api-client.ts          # API-клиент подготовки данных и проверки постусловий
│   └── lock.ts                # межпроцессная блокировка для тестов общего состояния (веса)
├── tests/
│   ├── setup/auth.setup.ts    # storageState администратора и пользователя (.auth/*.json)
│   ├── api/                   # 23 API-теста (auth-catalog.spec.ts, workouts.spec.ts, admin.spec.ts)
│   └── ui/
│       ├── auth.spec.ts       # регистрация, вход, выход, next-редиректы, 429, восстановление пароля
│       ├── catalog.spec.ts    # поиск, фильтры, пагинация, пусто/загрузка/ошибка
│       ├── generator.spec.ts  # валидация, генерация, XAI, safety, Body Only, лимит мышц
│       ├── workout.spec.ts    # оценки/upsert, пропуск, замена, таймер, слоты, завершение, BUG-01
│       ├── history.spec.ts    # пусто, список, статистика, пагинация, ошибки
│       ├── profile.spec.ts    # просмотр, частичное обновление, очистка, ошибки
│       ├── admin.spec.ts      # CRUD, 409, валидация, RBAC 403, веса, пользователи, аудит
│       ├── states.spec.ts     # состояния загрузки/ошибок через route interception
│       ├── mobile.spec.ts     # 375×812: навигация, overflow, тач-цели
│       ├── a11y.spec.ts       # axe + клавиатура + skip-link
│       ├── visual.spec.ts     # визуальная регрессия desktop 1440×900
│       └── mobile-visual.spec.ts # визуальная регрессия mobile 375×812
├── k6/
│   ├── smoke.js               # нагрузочный smoke с порогами p95/error rate/checks
│   └── results/               # сохранённые результаты локального запуска
└── README.md
```

## 3. Установка

Требования: Node.js 22+, Docker Desktop / Docker Engine с `docker compose`.

```powershell
cd AI-Coach-web/e2e
npm install
npx playwright install chromium firefox
Copy-Item .env.example .env   # заполните пароли seed-пользователей
```

`.env` в git не коммитится (см. `.gitignore`). Для локального стека `docker-compose.e2e.yml`
создаёт seed-учётные записи из переменных `E2E_ADMIN_*` / `E2E_USER_*` (по умолчанию
`admin@example.com / AdminE2EPass123!` и `user@example.com / UserE2EPass123!` — только для
локального/CI-стенда, не для production).

## 4. Запуск стека

```powershell
cd AI-Coach-web/e2e
docker compose -f docker-compose.e2e.yml up -d --build --wait
# web: http://localhost:3000, API: http://localhost:8000, PostgreSQL внутри сети compose
# остановка:
docker compose -f docker-compose.e2e.yml down -v
```

В `docker-compose.e2e.yml` лимитер `/api/users/*` включён, но порог поднят до 10000 запросов/мин,
чтобы параллельные тесты с уникальными пользователями не упирались в 429. Сам сценарий 429
проверяется UI-тестом через перехват запроса.

## 5. Команды

Все команды выполняются из `AI-Coach-web/e2e` (или через `npm --prefix e2e ...` из корня web).

| Команда | Что делает |
| --- | --- |
| `npm test` | Полный прогон: setup + API + desktop (Chromium, Firefox, 1440×900) + mobile (Chromium, Firefox, 375×812) |
| `npm run test:headed` | Полный прогон с видимым окном браузера |
| `npm run test:ui` | Интерактивный Playwright UI Mode |
| `npm run test:api` | Только API-тесты (проект `api`) |
| `npm run test:ui-chromium` / `npm run test:ui-firefox` | Только desktop-проект в одном браузере |
| `npm run test:chromium` | Desktop + mobile в Chromium |
| `npm run test:mobile` | Только мобильные проекты (375×812, Chromium + Firefox) |
| `npm run test:visual` | Визуальная регрессия (`--grep @visual`) |
| `npm run test:a11y` | Доступность (`--grep @a11y`) |
| `npm run report` | Открыть HTML-отчёт `playwright-report/index.html` |
| `npm run typecheck` | `tsc --noEmit` для тестового проекта |

Примеры выборочного запуска:

```powershell
npx playwright test tests/ui/auth.spec.ts --project=desktop-chromium
npx playwright test --project=api --grep "feedback"
npx playwright test tests/ui/admin.spec.ts --project=desktop-firefox --headed
```

Visual-эталоны зависят от платформы: локально Windows используются файлы `*-win32.png`,
в CI (Ubuntu) — `*-linux.png`. Перегенерировать локальные эталоны:

```powershell
npx playwright test --grep "@visual" --update-snapshots
```

Linux-эталоны генерируются и коммитятся автоматически при первом push с visual-тестами в `master`
(шаг workflow), либо вручную через `workflow_dispatch` с `update_snapshots = true`.

## 6. Переменные окружения и профили

`utils/env.ts` загружает `.env` (не перезаписывая переменные, уже заданные в окружении).
Профиль задаётся `E2E_PROFILE=local|ci` (набор тестов и логика от профиля не зависят, различаются
только источники значений и `CI=true` в CI).

| Переменная | Назначение | local | ci |
| --- | --- | --- | --- |
| `E2E_PROFILE` | Профиль запуска | `local` | `ci` |
| `BASE_URL` | URL web | `http://localhost:3000` | `http://localhost:3000` |
| `API_URL` | URL backend API | `http://localhost:8000` | `http://localhost:8000` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Seed-администратор (read-only + админ-CRUD) | из `.env` | тестовые значения workflow |
| `USER_EMAIL` / `USER_PASSWORD` | Seed-пользователь (read-only сценарии каталога) | из `.env` | тестовые значения workflow |
| `E2E_ACTION_TIMEOUT` | Таймаут действий, мс | `15000` | `15000` |
| `E2E_EXPECT_TIMEOUT` | Таймаут ожиданий `expect`, мс | `7000` | `7000` |
| `CI` | Включает retries=1 и `forbidOnly` | не задан | `true` |

Секреты в репозиторий не попадают: `.env` в `.gitignore`, в workflow используются только
тестовые учётные записи одноразового Docker-стенда.

## 7. Архитектура POM и работа с данными

- **Page Objects** (`pages/*.page.ts`) содержат только локаторы (семантические: `data-testid`,
  ARIA-роли, label) и методы-действия/чтения состояния. Никаких `expect` внутри POM.
  Действия и навигация реализуют **Fluent Interface** (см. ниже).
- **Assertions** находятся только в `tests/**/*.spec.ts`.
- **Фикстуры** (`fixtures/test.ts`):
  - `api` — изолированный `APIRequestContext` (`ApiClient`) для подготовки данных и проверки
    постусловий UI-тестов (гибридный подход);
  - `user` — уникальный пользователь, созданный через `POST /api/users/register` + логин;
  - `adminToken` — JWT seed-администратора (кэшируется на воркер);
  - `loginAs(token, path)` — устанавливает JWT в `localStorage` до первой навигации.
- **storageState**: `tests/setup/auth.setup.ts` (проект `setup`, запускается как зависимость
  desktop/mobile-проектов) логинится через API и сохраняет `.auth/admin.json` и `.auth/user.json`.
  На них работают read-only сценарии каталога и админки. Мутирующие сценарии используют
  уникальных пользователей и очищают созданные записи в `finally`.
- **Изоляция**: каждый тест создаёт собственные данные (уникальный e-mail/название через
  timestamp + pid + счётчик), не зависит от порядка выполнения и не оставляет глобальных изменений
  (админ-CRUD удаляет созданные записи; настройки весов восстанавливают исходный активный профиль).
- **Ожидания**: только авто-ожидания Playwright и `expect.poll`/`toHaveText`; `waitForTimeout` и
  `sleep` в тестах не используются. `prefers-reduced-motion: reduce` включён в конфиге.
- **Селекторы**: стабильные `data-testid` из `AI-Coach-web/docs/test-ids.md`, роли и тексты —
  для пользовательских сообщений и ссылок.

### Fluent Interface в Page Object

Методы, инициирующие навигацию или существенное изменение состояния, возвращают не `void`,
а объект, пригодный для продолжения работы:

- **Та же страница** — `Promise<this>`: `open()`, `search()`, `selectFilter()`, `resetFilters()`,
  `nextPage()`/`prevPage()`, `selectMuscle()`, `setDuration()`, `submit()`, `rate()`, `skip()`,
  `replace()`, `save()`, `openTab()`, `applyAuditFilters()` и т.д. Возвращённый объект можно
  сохранить или продолжить цепочку вызовов.
- **Переход на другую страницу** — соответствующий Page Object:
  `AppShell.logout(): Promise<LoginPage>`, `AppShell.openAdminFromHeader(): Promise<AdminPage>`,
  `LoginPage.goToRegister(): Promise<RegisterPage>`, `WorkoutPage.complete(): Promise<HistoryPage>`,
  `HistoryPage.openWorkout(): Promise<WorkoutPage>`.
- **Неоднозначный переход** — `Promise<this>`: например, `LoginPage.login()` и
  `RegisterPage.register()` могут завершиться ошибкой валидации/401/409/429 и оставить пользователя
  на исходной форме, поэтому метод возвращает текущий Page Object; после успеха используйте
  `waitForPath()`/`waitForURL` и ассерты.
- **Read-only методы** (`statusText()`, `cardTitles()`, `errorText()`, `isVisible()` и т.п.)
  не менялись и возвращают прочитанное значение/состояние.

Примеры:

```ts
// Цепочка действий на одной странице (каждая операция возвращает this).
const catalog = new CatalogPage(page);
await catalog
  .open()
  .then((pageObject) => pageObject.search("press"))
  .then((pageObject) => pageObject.selectFilter("level", "Beginner"))
  .then((pageObject) => pageObject.resetFilters());

// Переход возвращает следующий Page Object.
const history = await workoutPage.complete();
await history.waitForPath(/\/history$/);
await expect(history.cards.first()).toBeVisible();

const loginPage = await shell.logout();
await loginPage.waitForPath(/\/login(\?.*)?$/);
```

## 8. Проекты Playwright

| Проект | Браузер | Viewport | Тесты |
| --- | --- | --- | --- |
| `setup` | без браузера (API) | — | генерация `.auth/*.json` |
| `api` | без браузера (`request`) | — | `tests/api/**/*.spec.ts` |
| `desktop-chromium` | Chromium | 1440×900 | `tests/ui/*` кроме `mobile*` |
| `desktop-firefox` | Firefox | 1440×900 | `tests/ui/*` кроме `mobile*` |
| `mobile-chromium` | Chromium | 375×812 | `tests/ui/mobile*.spec.ts` |
| `mobile-firefox` | Firefox | 375×812 | `tests/ui/mobile*.spec.ts` |

## 9. Отчёты и артефакты

- HTML: `playwright-report/index.html` (reporter `html`, `open: never`).
- JUnit XML: `test-results/junit.xml` (интеграция с CI-системами).
- JSON: `test-results/results.json` (метрики, анализ flaky/retries).
- При падении: `test-results/artifacts/**` — screenshot (`only-on-failure`), trace
  (`retain-on-failure`), video (`retain-on-failure`). Для просмотра trace:
  `npx playwright show-trace test-results/artifacts/<...>/trace.zip`.
- Список: `playwright-report/data` и консольный `list`-reporter.

## 10. Retries и анализ flaky

- Локально `retries = 0`: нестабильность видна сразу.
- В CI `retries = 1`: тест, прошедший со второй попытки, попадает в статистику `flaky`
  (JSON/HTML-отчёт, строка `N flaky` в выводе). Flaky-тесты не скрываются: по ним проводится
  анализ причин и стабилизация (см. отчёт ЛР9 в wiki).

## 11. Нагрузочный smoke k6

```powershell
cd AI-Coach-web/e2e
New-Item -ItemType Directory -Force k6/results | Out-Null
docker run --rm -v "${PWD}/k6:/scripts" -w /scripts `
  grafana/k6 run -e API_URL=http://host.docker.internal:8000 `
  --summary-export=results/smoke-summary.json smoke.js
```

Сценарий: 10 VU, 30 секунд, `GET /health`, `GET /api/exercises?skip=0&limit=12`,
`GET /api/workouts/form-data`. Пороги: `http_req_failed < 1 %`, `http_req_duration p(95) < 500 мс`,
`checks > 99 %`. Результаты сохраняются в `k6/results/`.

## 12. CI (GitHub Actions)

Workflow `.github/workflows/e2e.yml` (бейдж в корневом `README.md`):

1. checkout `AI-Coach-web` и `AI-Coach-backend` (для сборки backend-образа);
2. `npm ci` + `npx playwright install --with-deps chromium firefox`;
3. `docker compose -f e2e/docker-compose.e2e.yml up -d --build --wait` (PostgreSQL + API + web);
4. k6 smoke (пороги обязательны к выполнению);
5. Playwright: `npx playwright test` (все проекты, `CI=true`, retries=1);
6. при падении — `docker compose logs` и артефакты (screenshot/trace/video);
7. загрузка `playwright-report`, `test-results/junit.xml|results.json`, `k6-smoke`;
8. `docker compose down -v`.

Ненулевой код возврата Playwright/k6 завершает job с ошибкой. Существующий `ci.yml`
(typecheck, lint, unit-тесты с покрытием, build) не изменён.

## 13. Ограничения

- Подтверждение сброса пароля с валидным токеном не проверяется через UI E2E: доставка писем в
  учебном проекте не настроена, токен доступен только в dev-логе backend. UI проверяет запрос
  сброса (202), валидацию формы и обработку невалидного токена; валидный сценарий покрыт
  pytest-тестами backend.
- Rate limit 429 в UI проверяется перехватом ответа (`page.route`); реальный лимитер в E2E-стенде
  поднят для параллельных тестов.
- Визуальная регрессия привязана к платформе (Windows/Linux) и браузеру; эталоны для Linux
  генерируются в CI-окружении.
- SonarQube в проекте не настроен (quality gate не подтверждён); см. корневой README.
