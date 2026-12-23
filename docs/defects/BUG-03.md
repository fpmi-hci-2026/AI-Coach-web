# BUG-03 — Доступное имя кнопок не содержит видимый текст (/admin, /assistant)

| Поле | Значение |
| ---- | -------- |
| **ID** | BUG-03 |
| **Заголовок** | Кнопки редактирования в `/admin` и кнопки копирования в `/assistant` имеют `aria-label`, не содержащий видимый текст (WCAG 2.5.3, axe `label-content-name-mismatch`) |
| **Компонент** | `AI-Coach-web` → `/admin` (`SimpleReferenceManager.tsx`, `DifficultyWordsManager.tsx`, `SettingsManager.tsx`, `ExercisesManager.tsx`), `/assistant` (`AssistantView.tsx`) |
| **Severity** | Medium (S2 — серьёзное нарушение доступности) |
| **Priority** | Medium |
| **Тип** | Дефект доступности (accessible name / voice control), найден axe-core |
| **Статус** | Исправлен, axe-тесты зелёные |
| **Найден** | 2026-12-23, автоматической проверкой `@axe-core/playwright` |

## Окружение

- `AI-Coach-web` master `3283ba8` (red), Next.js 16.4.5, Chromium + Firefox, viewport 1440×900.
- `@axe-core/playwright` 4.10 (WCAG 2.0/2.1 A/AA).
- Локальный Docker-стенд `e2e/docker-compose.e2e.yml`; воспроизводится в CI (Ubuntu).

## Предусловия

1. Администратор авторизован (seed-администратор, токен в `localStorage`).
2. Пользователь авторизован для проверки `/assistant`.

## Шаги воспроизведения

1. Открыть `/admin`, вкладка «Ограничения» (аналогично «Инвентарь», «Слова сложности», «Веса модели», «Упражнения»).
2. Запустить axe-core: кнопки «Изменить» имеют `aria-label="Редактировать: <название>"` при видимом тексте «Изменить»; в «Весах модели» — `aria-label="Редактировать профиль: <название>"`; в «Упражнениях» — `aria-label="Открыть карточку упражнения: <название>"` при видимом тексте «Карточка».
3. Открыть `/assistant`, запустить axe-core: 9 кнопок с видимым текстом «Копировать» имеют `aria-label="Скопировать команды"`.

## Ожидаемый результат

- Видимый текст кнопки входит в её доступное имя (WCAG 2.5.3 Label in Name): пользователь голосового управления может произнести видимую надпись и активировать кнопку.
- `axe` возвращает 0 нарушений `label-content-name-mismatch` на `/admin` (все вкладки) и `/assistant`.

## Фактический результат

- `/assistant`: `label-content-name-mismatch` (serious), 9 узлов — `button[data-testid="assistant-copy-prepare"]` и др.: `aria-label="Скопировать команды"`, видимый текст «Копировать» не входит в доступное имя.
- `/admin` → «Ограничения»: 3 узла `button[aria-label^="Редактировать:"]` (видимый текст «Изменить»).
- `/admin` → «Веса модели»: 1 узел `button[data-testid="admin-settings-edit-1"]` (`aria-label="Редактировать профиль: …"`, видимый текст «Изменить»).
- Аналогичная проблема в «Словах сложности» (`Редактировать слово: …`) и «Упражнениях» (`Открыть карточку упражнения: …` при видимом «Карточка»).

## Причина

`aria-label` полностью перекрывал видимый текст кнопки и содержал синоним («Редактировать» вместо
«Изменить», «Скопировать» вместо «Копировать», «Открыть карточку…» вместо «Карточка»), поэтому
видимая надпись не являлась частью доступного имени.

## Исправление

- `AssistantView.tsx`: `aria-label` → «Копировать команды» / «Скопировано» (содержит видимый текст).
- `SimpleReferenceManager.tsx`: `aria-label="Изменить: <название>"`.
- `DifficultyWordsManager.tsx`: `aria-label="Изменить слово: <слово>"`.
- `SettingsManager.tsx`: `aria-label="Изменить профиль: <название>"`.
- `ExercisesManager.tsx`: `aria-label="Карточка упражнения: <название>"`.

Коммит исправления: `1797460` — `LR9: align button accessible names with visible text (BUG-03)`.

## Цикл red → green

| Фаза | Что | Ссылка |
| ---- | --- | ------ |
| Red (падающие автотесты) | `e2e/tests/ui/a11y.spec.ts` → «axe: /assistant — без critical/serious нарушений (BUG-03)» и «axe: все вкладки /admin — без critical/serious нарушений (BUG-03)»: `label-content-name-mismatch` | — |
| Red (CI) | E2E run `51410206771` (commit `3283ba8`), шаг «Run Playwright tests» — failure; оба теста упали в Chromium и Firefox | https://github.com/fpmi-hci-2026/AI-Coach-web/actions/runs/51410206771 |
| Fix | Коммит `1797460` | https://github.com/fpmi-hci-2026/AI-Coach-web/commit/1797460 |
| Green (CI) | E2E run `51412215504` (commit `6f29911`) — success; axe-тесты `/assistant` и всех вкладок `/admin` прошли | https://github.com/fpmi-hci-2026/AI-Coach-web/actions/runs/51412215504 |

## Вложения

- Автотесты: `AI-Coach-web/e2e/tests/ui/a11y.spec.ts` (тесты с пометкой BUG-03).
- Вывод axe: `[serious] label-content-name-mismatch: Elements must have their visible text as part of their accessible name (9 nodes) … button[data-testid="assistant-copy-prepare"]`, `… button[aria-label="Редактировать: Knee (Колени)"]`, `… button[data-testid="admin-settings-edit-1"]`.
- Артефакты red-прогона CI: artifact `playwright-artifacts` в run `51410206771`.
- Отчёт в wiki: `AI-Coach.wiki/lr9/defects/BUG-03.md`.
