# BUG-01 — После замены упражнения статус показывает «Оценка -1 / 10»

| Поле | Значение |
| ---- | -------- |
| **ID** | BUG-01 |
| **Заголовок** | После замены упражнения на безопасный аналог статус элемента показывает «Оценка -1 / 10» вместо «Не оценено» |
| **Компонент** | `AI-Coach-web` → `/workout/[workoutId]` (`src/components/workout/WorkoutExecutionView.tsx`, `src/lib/workouts.ts`) |
| **Severity** | Medium (S2 — некорректное отображение данных в основном сценарии) |
| **Priority** | High (видно сразу после замены и после перезагрузки страницы) |
| **Тип** | Функциональный дефект (состояние UI не соответствует контракту API) |
| **Статус** | Исправлен, регрессионный тест зелёный |
| **Найден** | 2026-12-23, UI-тестированием при выполнении ЛР9 |

## Окружение

- `AI-Coach-web` master `3283ba8` (red), Next.js 16.4.5, React 19, Chromium + Firefox (Playwright 1.66.1), viewport 1440×900.
- `AI-Coach-backend` master `011e9a3`, FastAPI + PostgreSQL 16 в `docker-compose.e2e.yml` (seed-данные, 2909 упражнений).
- ОС: Windows 11 (локально), Ubuntu (CI). Воспроизводится на обоих браузерах и в CI.

## Предусловия

1. Пользователь авторизован (уникальный пользователь создан через API).
2. Через `POST /api/workouts/generate` создана тренировка `{target_muscles: ["Quadriceps"], duration: 45, user_level_str: "Beginner", equipment: ["Body Only", "Dumbbell"], injuries: []}`.
3. Первый элемент плана (`All Fours Quad Stretch` / аналогичный warm-up) имеет безопасный аналог для замены.

## Шаги воспроизведения

1. Открыть `/workout/{workoutId}`.
2. Убедиться, что активный элемент — первый слот, статус `workout-item-status` = «Не оценено».
3. Нажать «Заменить на аналог» (`data-testid="workout-replace"`).
4. Дождаться сообщения `workout-replace-success` («Упражнение заменено на безопасный аналог. Новое упражнение: …»).
5. Посмотреть бейдж статуса `workout-item-status` и стиль чипа слота.
6. Сравнить с `GET /api/workouts/{workoutId}` и повторить шаг 3 после перезагрузки страницы.

## Ожидаемый результат

- После замены backend сбрасывает оценку: `rating = -1`, `is_skipped = false` (служебное значение «оценка сброшена»).
- UI показывает нейтральный статус **«Не оценено»** (rating −1 не является допустимой оценкой 1–10), слот не получает стиль оценённого (`slot-chip--rated`).
- После последующей оценки, например 9, статус меняется на «Оценка 9 / 10», `rating = 9`.

## Фактический результат

- Бейдж показывает **«Оценка -1 / 10»** и получает стиль `badge--success`; чип слота получает `slot-chip--rated` (как оценённый).
- API при этом возвращает корректные данные: `{ "rating": -1, "is_skipped": false }`.
- После перезагрузки и перехода на слот 1 отображается то же некорректное «Оценка -1 / 10».
- Сообщение об успешной замене и новое название упражнения при этом корректны.

## Причина

В `WorkoutExecutionView.tsx` статус вычислялся как
`activeItem.is_skipped ? "Пропущено" : activeItem.rating !== null ? "Оценка ${rating} / 10" : "Не оценено"`,
то есть любое не-null значение, включая служебное `-1` после замены, трактовалось как оценка 1–10.
Класс `slot-chip--rated` вычислялся по тому же условию `rating !== null && !is_skipped`.

## Исправление

- В `src/lib/workouts.ts` добавлены чистые функции `isItemRated` (`!is_skipped && rating >= 1`) и
  `workoutItemStatusLabel` (единый источник текста статуса для UI и unit-тестов).
- `WorkoutExecutionView.tsx` использует `isItemRated` / `workoutItemStatusLabel` для бейджа и стиля слота.
- `isItemCompleted` (признак «элемент обработан») не изменён — заменённый элемент по-прежнему считается обработанным.
- Добавлены unit-тесты в `src/lib/workouts.test.ts` (unrated, rated 1/8, skipped, reset после замены).

Коммит исправления: `75776d5` — `LR9: fix workout item status after replacement (BUG-01)`.

## Цикл red → green

| Фаза | Что | Ссылка |
| ---- | --- | ------ |
| Red (падающий автотест) | `e2e/tests/ui/workout.spec.ts` → «BUG-01: после замены упражнения статус не показывает «Оценка -1 / 10»»: `Expected: "Не оценено"`, `Received: "Оценка -1 / 10"` | — |
| Red (CI) | E2E run `51410206771` (commit `3283ba8`), шаг «Run Playwright tests» — failure; тот же тест упал в Chromium и Firefox | https://github.com/fpmi-hci-2026/AI-Coach-web/actions/runs/51410206771 |
| Fix | Коммит `75776d5` | https://github.com/fpmi-hci-2026/AI-Coach-web/commit/75776d5 |
| Green (CI) | E2E run `51412215504` (commit `6f29911`) — success; регрессионный тест и остальные 177 не-visual тестов прошли | https://github.com/fpmi-hci-2026/AI-Coach-web/actions/runs/51412215504 |

## Вложения

- Автотест: `AI-Coach-web/e2e/tests/ui/workout.spec.ts` (тест «BUG-01…»), unit-тесты: `AI-Coach-web/src/lib/workouts.test.ts`.
- Вывод локального падающего прогона (Chromium и Firefox):
  `Expected: "Не оценено" / Received: "Оценка -1 / 10"`.
- Артефакты red-прогона CI: artifact `playwright-artifacts` (screenshot, trace, video для упавшего теста) в run `51410206771`.
- Артефакты зелёного прогона: `playwright-report`, `test-results/junit.xml` в run `51412215504`.
- Отчёт в wiki: `AI-Coach.wiki/lr9/defects/BUG-01.md`.
