# BUG-04 — Закрытие XAI-модалки клавишей Escape не возвращает фокус

| Поле | Значение |
| ---- | -------- |
| **ID** | BUG-04 |
| **Заголовок** | При закрытии модалки «Почему рекомендовано?» клавишей Escape фокус теряется (уходит на `<body>`) вместо возврата на кнопку-источник |
| **Компонент** | `AI-Coach-web` → `/generator` (`src/components/generator/GeneratorView.tsx`, модалка XAI) |
| **Severity** | Low/Medium (S3 — доступность с клавиатуры, нарушение ожидаемого управления фокусом WCAG 2.4.3) |
| **Priority** | Medium |
| **Тип** | Дефект доступности / состояния UI (управление фокусом), найден UI-тестом |
| **Статус** | Исправлен, регрессионный тест зелёный |
| **Найден** | 2026-12-23, UI-тестированием при выполнении ЛР9 |

## Окружение

- `AI-Coach-web` master `3283ba8` (red), Next.js 16.4.5, React 19, Chromium + Firefox (Playwright 1.66.1), viewport 1440×900.
- `AI-Coach-backend` master `011e9a3` в `docker-compose.e2e.yml`.
- Воспроизводится в Chromium и Firefox, локально и в CI.

## Предусловия

1. Пользователь авторизован, открыт `/generator`, справочники загружены.
2. Сгенерирован план: выбрана мышца `Quadriceps`, остальные поля по умолчанию, нажата «Создать программу».

## Шаги воспроизведения

1. В карточке первого упражнения плана нажать кнопку «Почему рекомендовано?» (`data-testid="generator-plan-xai-{workout_item_id}"`).
2. Убедиться, что модалка `xai-modal` открыта, а фокус установлен на кнопке закрытия (`xai-modal-close`).
3. Нажать клавишу `Escape`.
4. Проверить, на каком элементе находится фокус (`document.activeElement` / `data-testid`).
5. Для сравнения: открыть модалку снова и закрыть кнопкой «Понятно» (`xai-modal-ok`).

## Ожидаемый результат

- Модалка закрывается, фокус возвращается на кнопку-источник `generator-plan-xai-{id}` — так же, как при закрытии кнопкой закрытия, «Понятно» или кликом по подложке (требование `docs/test-ids.md`, раздел 10: «закрытие Esc, возврат фокуса на кнопку-источник»).
- Пользователь клавиатуры продолжает работу с того же места плана, не начиная обход страницы заново.

## Фактический результат

- Модалка закрывается, но фокус оказывается на `<body>`: `document.activeElement?.getAttribute("data-testid")` возвращает `null` вместо `generator-plan-xai-{id}`.
- При закрытии кнопкой «Понятно» или крестиком фокус корректно возвращается на кнопку-источник.

## Причина

Обработчик `keydown` в `useEffect` модалки вызывал `setXaiExercise(null)` напрямую и обходил
`closeXai()`, который восстанавливает фокус из `lastXaiTriggerRef.current`.

## Исправление

- `closeXai` объявлен до `useEffect` и вызывается из обработчика `Escape`; добавлен в зависимости эффекта.
- Поведение закрытия по Escape, клику по подложке, крестику и «Понятно» унифицировано.

Коммит исправления: `6f29911` — `LR9: restore focus to XAI trigger on Escape (BUG-04)`.

## Цикл red → green

| Фаза | Что | Ссылка |
| ---- | --- | ------ |
| Red (падающий автотест) | `e2e/tests/ui/generator.spec.ts` → «XAI-модалка: текст объяснения, фокус на кнопке закрытия, Escape и «Понятно» закрывают, фокус возвращается»: `Expected: "generator-plan-xai-451"`, `Received: null` | — |
| Red (CI) | E2E run `51410206771` (commit `3283ba8`), шаг «Run Playwright tests» — failure; тест упал в Chromium и Firefox | https://github.com/fpmi-hci-2026/AI-Coach-web/actions/runs/51410206771 |
| Fix | Коммит `6f29911` | https://github.com/fpmi-hci-2026/AI-Coach-web/commit/6f29911 |
| Green (CI) | E2E run `51412215504` (commit `6f29911`) — success; регрессионный тест прошёл | https://github.com/fpmi-hci-2026/AI-Coach-web/actions/runs/51412215504 |

## Вложения

- Автотест: `AI-Coach-web/e2e/tests/ui/generator.spec.ts` (тест «XAI-модалка…»).
- Вывод локального падающего прогона: `Expected: "generator-plan-xai-451" / Received: null`.
- Артефакты red-прогона CI: artifact `playwright-artifacts` (screenshot, trace, video) в run `51410206771`.
- Отчёт в wiki: `AI-Coach.wiki/lr9/defects/BUG-04.md`.
