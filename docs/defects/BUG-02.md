# BUG-02 — Недостаточный контраст подсказки выбранного варианта на /generator

| Поле | Значение |
| ---- | -------- |
| **ID** | BUG-02 |
| **Заголовок** | Подсказка `.choice__hint` в выбранном/наведённом варианте radiogroup на `/generator` имеет контраст 4,44:1 (< 4,5:1, WCAG 1.4.3) |
| **Компонент** | `AI-Coach-web` → `/generator` (`src/app/globals.css`, класс `.choice__hint`) |
| **Severity** | Medium (S2 — серьёзное нарушение доступности WCAG AA) |
| **Priority** | Medium |
| **Тип** | Дефект доступности (контраст текста), найден axe-core |
| **Статус** | Исправлен, axe-тест зелёный |
| **Найден** | 2026-12-23, автоматической проверкой `@axe-core/playwright` |

## Окружение

- `AI-Coach-web` master `3283ba8` (red), Next.js 16.4.5, Chromium + Firefox, viewport 1440×900.
- `@axe-core/playwright` 4.10 с тегами `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`.
- Локальный Docker-стенд `e2e/docker-compose.e2e.yml`; воспроизводится в CI (Ubuntu).

## Предусловия

1. Пользователь авторизован (уникальный пользователь создан через API).
2. Открыта страница `/generator`, справочники `/api/workouts/form-data` загружены.

## Шаги воспроизведения

1. Перейти на `/generator` и дождаться активности кнопки «Создать программу».
2. По умолчанию в блоке «Доступный инвентарь» выбран вариант «Из профиля» (`.choice:has(input:checked)`), его подсказка `.choice__hint` отображается на фоне `--color-primary-50` (#eff6ff).
3. Запустить axe-core (WCAG 2.0/2.1 A/AA) или измерить контраст текста подсказки.

## Ожидаемый результат

- Нарушений WCAG AA нет: контраст текста подсказки к фону ≥ 4,5:1 для обычного текста 13px в любом состоянии (обычный, наведение, выбранный вариант).
- `axe` возвращает 0 нарушений уровня critical/serious на `/generator`.

## Фактический результат

- `axe-core`: нарушение `color-contrast` (impact: **serious**), 2 узла:
  `div[aria-label="Режим выбора инвентаря"] > .choice:nth-child(1) > span > .choice__hint`.
- Контраст 4,44:1: цвет текста `#6b7280` (`--color-text-secondary`) на фоне `#eff6ff` (`--color-primary-50`); требуется 4,5:1 (13px, обычное начертание).
- На белом фоне та же подсказка даёт 4,83:1 (проходит), проблема проявляется в выбранном/наведённом варианте.

## Причина

`.choice__hint` использовал `--color-text-secondary` (#6b7280), который проходит на белом фоне,
но не проходит на голубой подсветке `--color-primary-50` выбранного/наведённого `.choice`.

## Исправление

- В `src/app/globals.css` для `.choice__hint` цвет изменён на `var(--color-text-on-soft)` (#374151),
  что даёт контраст > 7:1 и на белом фоне, и на `#eff6ff`.
- Визуальный эталон `/generator` для Windows/Linux перегенерирован после изменения стиля.

Коммит исправления: `0bc4f67` — `LR9: fix choice hint contrast on generator page (BUG-02)`.

## Цикл red → green

| Фаза | Что | Ссылка |
| ---- | --- | ------ |
| Red (падающий автотест) | `e2e/tests/ui/a11y.spec.ts` → «axe: /catalog и /generator — без critical/serious нарушений (BUG-02 для /generator)»: `генератор /generator: серьезные нарушения доступности (color-contrast)` | — |
| Red (CI) | E2E run `51410206771` (commit `3283ba8`), шаг «Run Playwright tests» — failure; тест упал в Chromium и Firefox | https://github.com/fpmi-hci-2026/AI-Coach-web/actions/runs/51410206771 |
| Fix | Коммит `0bc4f67` | https://github.com/fpmi-hci-2026/AI-Coach-web/commit/0bc4f67 |
| Green (CI) | E2E run `51412215504` (commit `6f29911`) — success; axe-тест `/catalog` и `/generator` прошёл | https://github.com/fpmi-hci-2026/AI-Coach-web/actions/runs/51412215504 |

## Вложения

- Автотест: `AI-Coach-web/e2e/tests/ui/a11y.spec.ts` (тест с пометкой BUG-02).
- Вывод axe (локально и в CI): `[serious] color-contrast: Elements must meet minimum color contrast ratio thresholds (2 nodes) … insufficient color contrast of 4.44 (foreground #6b7280, background #eff6ff, 9.8pt/13px)`.
- Артефакты red-прогона CI: artifact `playwright-artifacts` (screenshot, trace, video) в run `51410206771`.
- Отчёт в wiki: `AI-Coach.wiki/lr9/defects/BUG-02.md`.
