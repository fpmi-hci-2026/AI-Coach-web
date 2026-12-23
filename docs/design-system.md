# Дизайн-система AI Coach Web

Документ фиксирует перенос дизайн-токенов из
`AI-Coach.wiki/Руководство по стилям Style Guide (ЛР5).md` в CSS custom properties
файла `src/app/globals.css`, а также исправления по доступности и адаптивности.

## 1. Токены

| Группа | CSS custom properties | Примечание |
| ------ | --------------------- | ---------- |
| Primary | `--color-primary-50/100/200/600/700/800` | `#2563EB`, `#1D4ED8`, `#1E40AF` из Style Guide |
| Success | `--color-success-50/100/600/700/800` | `--color-success-600` исправлен на `#15803D` |
| Warning | `--color-warning-50/100/200/500/800` | `#F59E0B`, `#92400E` |
| Danger | `--color-danger-50/100/200/600/700` | `#DC2626`, `#B91C1C` |
| Нейтральные | `--color-bg/surface/surface-alt/border/border-strong/text/text-secondary/text-on-soft` | `#F9FAFB`, `#FFFFFF`, `#111827`, `#6B7280` и др. |
| Типографика | `--font-sans`, `--text-xs…--text-hero` | Inter Variable (`@fontsource-variable/inter`) + системный fallback, `clamp()` |
| Ритм и форма | `--space-1…--space-12`, `--radius-*`, `--shadow-*`, `--tap-target` | Сетка 8pt, тач-цели `44px` |

## 2. Исправление контраста зелёного

В Style Guide ЛР5 для кнопок/бейджей успеха указан `#16A34A` с утверждением о
контрасте `4,52 : 1` с белым. Фактический расчёт по WCAG 2.1 даёт **3,30 : 1** —
ниже требуемых 4,5 : 1.

| Пара | Контраст | Статус |
| ---- | -------- | ------ |
| `#16A34A` на `#FFFFFF` (было) | 3,30 : 1 | не проходит AA |
| `#15803D` на `#FFFFFF` (стало, `--color-success-600`) | **5,02 : 1** | проходит AA |
| `#166534` на `#DCFCE7` (текст success-бейджей) | 6,49 : 1 | проходит AA |
| `#2563EB` на `#FFFFFF` | 5,17 : 1 | проходит AA |
| `#DC2626` на `#FFFFFF` | 4,83 : 1 | проходит AA |
| `#6B7280` на `#FFFFFF` | 4,83 : 1 | проходит AA |
| `#6B7280` на `#F9FAFB` | 4,63 : 1 | проходит AA |
| `#92400E` на `#FFFBEB` | 6,84 : 1 | проходит AA/AAA |

## 3. Доступность и адаптивность

- Видимый `:focus-visible`: `outline: 3px solid var(--color-focus)` (`#1D4ED8`,
  6,7 : 1 на белом) + `outline-offset: 2px`; для полей — рамка и мягкое кольцо.
- Все интерактивные элементы (кнопки, ссылки навигации, поля, ссылки таб-бара)
  имеют минимальную высоту/область `44px` (`--tap-target`).
- `prefers-reduced-motion: reduce` отключает анимации, переходы и smooth-scroll;
  `spinner` останавливается.
- Типографика резиновая (`clamp()`), максимальная ширина контейнера `1200px`,
  `overflow-x: clip` у `body`; сетки каталога и фильтров на CSS Grid с
  `auto-fill / auto-fit` и `minmax(min(100%, …), 1fr)`.
- Mobile-first: до `900px` показывается фиксированная нижняя навигация
  (`env(safe-area-inset-bottom)`), шапка `position: sticky` с учётом
  `env(safe-area-inset-top)`; с `900px` — горизонтальная навигация в шапке.
- Семантика: `header/main/nav/section/article`, один `h1` на страницу, `h2/h3`
  по иерархии, `label` связаны с `input/select`, `aria-invalid`,
  `aria-describedby`, `role="alert"`, `aria-live`, `aria-busy`, `aria-current`.
- Skip-link «Перейти к основному содержимому».
- Иконки — `lucide-react`; декоративные иконки помечены `aria-hidden="true"`.

## 4. Расширение ЛР8: экраны, адаптивность, доступность

- Все новые экраны (генератор, выполнение тренировки, история, профиль, админка,
  восстановление доступа, ИИ-помощник) используют те же CSS-переменные из `globals.css`
  (`--color-*`, `--text-*`, `--space-*`, `--radius-*`, `--tap-target`, `--transition-fast`).
- Общие компоненты: `.card`, `.chip` (семантика: мышцы — primary, инвентарь — success,
  ограничения — danger), `.choice-grid` (нативные radio/checkbox с областью ≥ 44 px),
  `.badge--success/danger/warning`, `.safety-panel`, `.modal-backdrop/.modal`,
  `.timer-display` (`tabular-nums`), `.stat-grid/.stat-card`, `.admin-tabs/.admin-row`,
  `.code-block` (`white-space: pre-wrap` — без горизонтального скролла).
- Брейкпоинт навигации изменён на `1024px`: до него — фиксированная нижняя навигация из 5
  пунктов и `sticky`-шапка, с него — горизонтальная навигация в шапке. Сетки новых экранов:
  `repeat(auto-fit, minmax(min(100%, …), 1fr))` и двухколоночные раскладки на `≥ 640/900/1024px`.
- Тач-цели новых интерактивных элементов (`btn`, `chip`, `slot-chip`, `admin-tab`,
  `icon-button`, `icon-link`, `mobile-nav__link`) — не менее `44×44 px`; модальные окна
  закрываются по Esc и возвращают фокус; ошибки форм связаны через `aria-describedby` и
  `role="alert"`; загрузки — `role="status"`/`aria-busy`.
- Логотип и иконки: `public/logo.svg` (векторный знак), `favicon.ico` (16/32 px PNG внутри ICO),
  `apple-touch-icon.png` (180×180), `icon-192.png`, `icon-512.png`; подключены в
  `metadata.icons` в `src/app/layout.tsx`. В интерфейсе используется React-компонент
  `BrandMark` с тем же знаком.
- Проверено в headless Chrome: на ширинах 320, 375, 414, 768, 1024, 1280, 1440, 1920 px
  `document.documentElement.scrollWidth <= window.innerWidth` для ключевых страниц; на 320 px
  нижняя навигация `position: fixed` (5 ссылок 64×64 px), шапка `sticky`.

## 5. Проверка

```powershell
npm run typecheck
npm run lint
npm run test:coverage
npm run build
```

Фактический результат после ЛР8: 85 тестов, покрытие `src/lib/**` — 98,93 % (statements/lines),
typecheck, lint и production-сборка проходят. Результаты фиксируются в отчёте ЛР8.
