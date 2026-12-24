# Тестовые идентификаторы и сценарии (AI-Coach-web, ЛР8)

Документ для E2E-тестов (Playwright, ЛР9): перечень страниц, стабильных `data-testid` и основных
пользовательских сценариев. Все селекторы — `data-testid`, не зависят от CSS-классов и текста
(текст используется только там, где это явно указано).

## 1. Обозначения

- Динамический суффикс `{id}` — числовой идентификатор из API (`workout_id`, `workout_item_id`,
  `injury.id`, `equipment.id`, `word.id`, `setting.id`, `user.id`, `exercise.id`, `audit.id`).
- `{slug}` — значение справочника в нижнем регистре, не буквенно-цифровые символы заменены на `-`
  (кириллица сохраняется): `Quadriceps → quadriceps`, `Body Only → body-only`,
  `Spine (Позвоночник) → spine-позвоночник`, `Knee (Колени) → knee-колени`.
- `{testIdPrefix}` — префикс для переиспользуемых компонентов:
  - `admin-injury` — ограничения (`/api/admin/injuries`);
  - `admin-equipment` — инвентарь (`/api/admin/equipment`);
  - `generator-safety` / `workout-safety` — блок безопасности (`SafetyPanel`);
  - `generator-plan` / `generator-cooldown` — карточки упражнений плана/заминки.
- Роли и доступ: защищённые маршруты требуют JWT в `localStorage` (ключ
  `ai-coach.access_token`). Администратор создаётся seed-скриптом backend из переменных
  `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` (в репозитории паролей нет).

## 2. Оболочка и навигация

| Область | `data-testid` | Примечание |
| --- | --- | --- |
| Шапка | `current-user`, `logout-button` | `logout-button` есть на всех защищённых экранах |
| Шапка (admin, < 1024px) | `header-admin-link` | иконка-ссылка 44×44, видна только `role=admin` на мобильных/планшетах |
| Навигация desktop | `desktop-nav-catalog`, `desktop-nav-generator`, `desktop-nav-history`, `desktop-nav-profile`, `desktop-nav-assistant`, `desktop-nav-admin` | видны при ширине ≥ 1024px; `desktop-nav-admin` только для `role=admin` |
| Навигация mobile | `mobile-nav-catalog`, `mobile-nav-generator`, `mobile-nav-history`, `mobile-nav-profile`, `mobile-nav-assistant` | фиксированная нижняя панель, 5 пунктов, ширина ≥ 1024px скрыта |
| Защита маршрутов | `auth-loading`, `auth-redirect`, `auth-forbidden`, `forbidden-home-link` | `auth-forbidden` — экран 403 «Доступ запрещён» при прямом URL `/admin` для не-admin |

Сценарии:
1. Неавторизованный переход на `/generator`, `/history`, `/profile`, `/admin`, `/workout/1`,
   `/assistant` → редирект на `/login?next=…` (`auth-redirect`/`auth-loading`).
2. Выход `logout-button` → `/login`, токен удалён.
3. Не-admin открывает `/admin` напрямую → `auth-forbidden` с текстом «403», ссылка
   `forbidden-home-link` ведёт в `/catalog`; запросы `/api/admin/*` не отправляются.
4. Admin на ширине 320px видит `header-admin-link` (≥ 44×44) и не видит `desktop-nav-admin`.

## 3. Лендинг, вход, регистрация

| Страница | `data-testid` |
| --- | --- |
| `/` | `home-login-link`, `home-register-link`, `home-start-link`, `home-catalog-link` |
| `/login` | `login-form`, `login-email`, `login-password`, `login-submit`, `login-error`, `login-forgot-link`, `login-register-link` |
| `/register` | `register-form`, `register-name`, `register-email`, `register-password`, `register-submit`, `register-error`, `register-login-link` |
| `/forgot-password` | `forgot-form`, `forgot-email`, `forgot-submit`, `forgot-error`, `forgot-success`, `forgot-confirm-link` (только после 202), `forgot-login-link`, `forgot-register-link` |
| `/reset-password` | `reset-form`, `reset-token`, `reset-new-password`, `reset-confirm-password`, `reset-submit`, `reset-error`, `reset-token-note`, `reset-success-block`, `reset-success`, `reset-login-link`, `reset-forgot-link`, `reset-login-back-link` |

Сценарии:
1. Регистрация нового пользователя (`register-*`) → автоматический вход → `/catalog`.
2. Вход (`login-email`, `login-password`, `login-submit`); после входа учитывается `?next=`
   (безопасный локальный путь), иначе `/catalog`.
3. Ошибки: пустые/некорректные поля — `field-error` (не `data-testid`), серверные 401/429 —
   `login-error`/`register-error`.
4. Восстановление: `/login` → `login-forgot-link` → `/forgot-password`; ввод e-mail →
   `forgot-success` (API всегда `202`, текст не раскрывает существование аккаунта) →
   `forgot-confirm-link` → `/reset-password`.
5. `/reset-password?token=<token>` предзаполняет `reset-token` из query-параметра.
   Валидация: токен ≥ 16 символов, пароль 8–128, совпадение паролей. Успех → `reset-success`
   («Пароль обновлён») и `reset-login-link`.
6. **Важно для E2E:** API не возвращает токен сброса в ответе. В локальном/dev-запуске backend
   (`APP_ENV=local`, не `production`) сырой токен пишется в лог backend в строке вида
   `... (TTL 30 мин): <token>` (URL-safe строка). В production запись в лог отключена, доставка
   писем в учебном проекте не настроена — для проверки confirm в E2E берите токен из dev-лога
   backend или создавайте его через прямой доступ к тестовому окружению.

## 4. Каталог упражнений (`/catalog`)

| Элемент | `data-testid` |
| --- | --- |
| Поиск | `catalog-search`, `catalog-search-submit`, `catalog-reset` |
| Фильтры | `catalog-filter-body-part`, `catalog-filter-equipment`, `catalog-filter-level`, `catalog-filter-type` |
| Сортировка | `catalog-sort` — значения `""` (по умолчанию, параметр `sort` не отправляется), `title_asc` (название А→Я), `title_desc` (название Я→А), `id_asc` (сначала по ID ↑), `id_desc` (сначала по ID ↓) |
| Служебные | `catalog-meta-warning`, `catalog-total`, `catalog-page` |
| Состояния | `catalog-loading`, `catalog-error`, `catalog-retry`, `catalog-empty`, `catalog-empty-reset` |
| Результаты | `catalog-list`, `catalog-card` |
| Пагинация | `catalog-prev`, `catalog-next` |

Сценарии:
1. Поиск по названию (`catalog-search` → `catalog-search-submit`) и фильтры по группе мышц,
   инвентарю, уровню и типу перезапрашивают список (`GET /api/exercises`) со сбросом `skip=0`.
2. Сортировка: выбор значения в `catalog-sort` сбрасывает `skip` на 0 и перезапрашивает список
   с параметром `sort=<значение>`; при значении `""` параметр `sort` в запросе отсутствует,
   порядок карточек прежний. Порядок карточек в `catalog-list` соответствует выбранной сортировке
   (регистронезависимо по названию / по ID; при равенстве названий — по ID).
3. Пагинация: `catalog-next`/`catalog-prev` меняют `skip` на ±12, `catalog-page` и `catalog-total`
   обновляются (общее число из `Content-Range`).
4. Сброс (`catalog-reset` или `catalog-empty-reset`) очищает поиск, фильтры и сортировку
   (возвращает значение по умолчанию) и сбрасывает `skip=0`.
5. Ошибка API → `catalog-error` + `catalog-retry`; пустой результат → `catalog-empty`.

## 5. Генератор тренировки (`/generator`)

| Элемент | `data-testid` |
| --- | --- |
| Корень страницы | `generator-page` |
| Загрузка/ошибка справочников | `generator-meta-loading`, `generator-meta-error`, `generator-meta-retry` |
| Форма | `generator-form`, `generator-error`, `generator-submit`, `generator-reset` |
| Мышцы | `generator-muscles-count`, `generator-muscle-{slug}`, `generator-muscles-error` |
| Длительность | `generator-duration` (число 30–120), `generator-duration-range` (ползунок 30–120, шаг 5), `generator-duration-error` |
| Уровень | `generator-level`, `generator-level-error` |
| Инвентарь | режимы: `generator-equipment-mode-profile`, `generator-equipment-mode-body-only`, `generator-equipment-mode-custom`; чипы: `generator-equipment-{slug}` (только в режиме custom); ошибка: `generator-equipment-error` |
| Ограничения | режимы: `generator-injuries-mode-profile`, `generator-injuries-mode-none`, `generator-injuries-mode-custom`; чипы: `generator-injury-{slug}` (только custom); ошибка: `generator-injuries-error` |
| Боковая панель | `generator-profile-summary`, `generator-profile-link`, `generator-last-workout`, `generator-last-workout-link` |
| Результат | `generator-result`, `generator-loading`, `generator-empty`, `generator-result-message`, `generator-start-workout` (ссылка `/workout/{workout_id}`), `generator-history-link` |
| План | `generator-plan`, `generator-plan-item-{workout_item_id}`, `generator-plan-xai-{workout_item_id}`, `generator-plan-empty` |
| Заминка | `generator-cooldown`, `generator-cooldown-item-{workout_item_id}`, `generator-cooldown-xai-{workout_item_id}`, `generator-cooldown-empty` |
| Безопасность | `generator-safety-panel`, `generator-safety-guarantee`, `generator-safety-injuries`, `generator-safety-flags`, `generator-safety-excluded` |
| Модалка XAI | `xai-modal`, `xai-modal-text`, `xai-modal-close`, `xai-modal-ok` |

Сценарии:
1. Валидация: отправить форму без мышц → `generator-muscles-error`; длительность 10 →
   `generator-duration-error`; режим custom без выбора → `generator-equipment-error` /
   `generator-injuries-error`; серверная ошибка (422/500) → `generator-error`.
2. Семантика профиля: режимы по умолчанию (`profile`) отправляют `equipment: null` и
   `injuries: null` (backend берёт значения профиля); `body-only` → `equipment: []`;
   `none` → `injuries: []`; `custom` → выбранные значения. Проверять по ответу генерации:
   `generator-safety-injuries`/`generator-safety-flags` пусты при `injuries: []`, а все карточки
   плана имеют оборудование «Собственный вес» при `equipment: []`.
3. Выбрать 1–8 мышц (9-я не добавляется — лимит 8), 30–120 минут, уровень, инвентарь/ограничения
   → `generator-submit` → `generator-result`, карточки плана с `generator-plan-item-*`.
   В каждой карточке отображаются: `slot_type`, `safety_verified`, название, мышца, инвентарь,
   уровень, тип, описание, `workout_item_id` (`Элемент #{id}`).
4. «Почему рекомендовано?» (`generator-plan-xai-{id}` или `generator-cooldown-xai-{id}`) →
   `xai-modal` с непустым `xai-modal-text`; закрытие `xai-modal-close`/`xai-modal-ok` или Esc.
5. После генерации `workout_id` сохраняется в `localStorage` (`ai-coach.last_workout_id`) и
   показывается `generator-last-workout-link`; `generator-start-workout` ведёт на
   `/workout/{workout_id}`.
6. Состояние empty до первой генерации: `generator-empty`.

## 6. Выполнение тренировки (`/workout/{workoutId}`)

| Элемент | `data-testid` |
| --- | --- |
| Корень/состояния | `workout-page`, `workout-loading`, `workout-error`, `workout-retry`, `workout-invalid-id`, `workout-empty`, `workout-error-history-link` |
| Навигация | `workout-back-link`, `workout-history-link`, `workout-complete` (переход в `/history`) |
| Слоты | `workout-slot-{index+1}` (1..N, атрибут `data-workout-item-id`), `workout-prev-slot`, `workout-next-slot` |
| Активное упражнение | `workout-active-exercise` (атрибут `data-workout-item-id`), `workout-exercise-title`, `workout-item-status`, `workout-xai` |
| Оценка/пропуск/замена | `workout-rating-select` (значения 1–10), `workout-rating-submit`, `workout-skip` (rating −1), `workout-replace`, `workout-feedback-success`, `workout-feedback-error`, `workout-replace-success`, `workout-replace-error` |
| Таймер отдыха | `workout-timer`, `workout-timer-display` (`00:45`), `workout-timer-status`, `workout-timer-start`, `workout-timer-pause`, `workout-timer-reset` |
| Прогресс | `workout-progress-text`, `workout-safety-panel`/`workout-safety-guarantee`/`workout-safety-injuries`/`workout-safety-flags`/`workout-safety-excluded` |

Сценарии:
1. Невалидный id (`/workout/abc`, `/workout/0`) → `workout-invalid-id`; несуществующий id →
   `workout-error` + `workout-retry`; чужая тренировка (403) → `workout-error` с текстом
   «Доступ запрещён».
2. Таймер: старт `00:45` → `workout-timer-start` → через ~1.2 c значение меняется (например
   `00:44`), статус «Таймер идёт»; `workout-timer-pause` останавливает отсчёт; `workout-timer-reset`
   возвращает `00:45`.
3. Оценка: выбрать 1–10 в `workout-rating-select` → `workout-rating-submit` →
   `workout-feedback-success`, `workout-item-status` содержит «Оценка N / 10»; повторная оценка
   перезаписывает (upsert).
4. Пропуск: `workout-skip` → `workout-feedback-success`, статус «Пропущено» (backend `rating=-1`,
   `is_skipped=true`).
5. Замена: `workout-replace` → успех `workout-replace-success` (новое название и XAI), либо при
   отсутствии безопасного аналога — `workout-replace-error` с текстом `detail` backend (409).
   После успешной замены статус элемента сбрасывается (`rating=-1`, не пропущен).
6. Переход по слотам: `workout-slot-N`, `workout-prev-slot` (disabled на первом),
   `workout-next-slot` (disabled на последнем); `data-workout-item-id` у
   `workout-active-exercise` меняется.
7. `workout-complete` → `/history`; тренировка уже сохранена генерацией и видна в истории.

## 7. История тренировок (`/history`)

| Элемент | `data-testid` |
| --- | --- |
| Корень | `history-page` |
| Статистика | `history-stats-section`, `history-period-select` (7/30/90/365), `history-stats-loading`, `history-stats-error`, `history-stats-retry`, `history-stats`, `history-stat-workouts`, `history-stat-minutes`, `history-stat-avg-rating`, `history-stat-skipped`, `history-stat-replaced`, `history-stat-feedback`, `history-muscles` |
| Список | `history-total`, `history-loading`, `history-error`, `history-retry`, `history-empty`, `history-empty-generator-link`, `history-list`, `history-card` (атрибут `data-workout-id`) |
| Карточка | `history-open-{workoutId}` (ссылка на выполнение), `history-toggle-{workoutId}` (`aria-expanded`), `history-details-{workoutId}`, `history-exercise-{workoutId}-{workoutItemId}` |
| Пагинация | `history-prev`, `history-next`, `history-pagination-page` (например `1 / 3`; общее число из `Content-Range`) |

Сценарии:
1. Нет тренировок → `history-empty` + `history-empty-generator-link` → `/generator`.
2. Есть тренировки: карточки `history-card`; счётчики оценённых/пропущенных бейджей; раскрытие
   `history-toggle-{id}` показывает `history-details-{id}` и список `history-exercise-*`
   (оценка N / 10, «Пропущено / заменено», «Без оценки»).
3. Смена периода `history-period-select` перезагружает статистику; средняя оценка выводится с
   запятой (`7,8 / 10`) или «—» при отсутствии оценок.
4. Пагинация: при > 10 тренировках `history-next` активен, `skip` увеличивается на 10,
   `history-pagination-page` меняется; `history-prev` возвращает назад.
5. Ошибка API → `history-error` с `history-retry`; ошибка статистики не скрывает список.

## 8. Профиль (`/profile`)

| Элемент | `data-testid` |
| --- | --- |
| Корень/состояния | `profile-page`, `profile-loading`, `profile-error`, `profile-retry` |
| Учётная запись | `profile-account`, `profile-name`, `profile-email`, `profile-role`, `profile-id`, `profile-admin-link` (только admin), `profile-assistant-link`, `profile-password-reset-link` |
| Сохранённые параметры | `profile-current`, `profile-current-level`, `profile-current-equipment`, `profile-current-injuries` |
| Форма | `profile-form`, `profile-meta-loading`, `profile-meta-error`, `profile-meta-retry`, `profile-level`, `profile-level-error`, `profile-save`, `profile-reset`, `profile-save-success`, `profile-save-error`, `profile-diff-summary` |
| Инвентарь | `profile-equipment-count`, `profile-equipment-{slug}`, `profile-equipment-clear`, `profile-equipment-error` |
| Ограничения | `profile-injuries-count`, `profile-injury-{slug}`, `profile-injuries-clear`, `profile-injuries-error` |

Сценарии:
1. Данные загружаются из `GET /api/users/me`; поля `profile-name/email/role/id` и текущие
   параметры отображены; при ошибке — `profile-error` + `profile-retry`.
2. Частичное обновление: изменить только уровень → `profile-diff-summary` содержит `level`,
   `profile-save` отправляет только `level`; переключить чип инвентаря/ограничения → в diff
   соответствующее поле; сохранить → `profile-save-success`, `profile-current-*` обновились.
3. Очистка: `profile-equipment-clear` / `profile-injuries-clear` → счётчик 0, diff содержит поле,
   сохранение отправляет `[]` и очищает список в профиле (`profile-current-equipment` —
   «не задан»).
4. Если изменений нет, `profile-save` disabled; при попытке сохранить без изменений (если
   кнопка разблокирована программно) — `profile-save-error`.
5. Серверная ошибка (например, неизвестное значение) → `profile-save-error` с `detail`.

## 9. Администрирование (`/admin`, только `role=admin`)

| Элемент | `data-testid` |
| --- | --- |
| Корень | `admin-page` |
| Вкладки | `admin-tab-overview`, `admin-tab-injuries`, `admin-tab-equipment`, `admin-tab-words`, `admin-tab-settings`, `admin-tab-users`, `admin-tab-exercises`, `admin-tab-audit`; панель: `admin-tabpanel-{tab}` |
| Обзор | `admin-overview`, `admin-stats-loading`, `admin-stats-error`, `admin-stats-retry`, `admin-stats`, `admin-stat-users`, `admin-stat-workouts`, `admin-stat-exercises`, `admin-stat-feedback`, `admin-stat-active-settings`, `admin-stats-settings-warning`, `admin-stats-refresh` |
| Справочники (injuries, equipment) | `{prefix}` = `admin-injury` или `admin-equipment`: `{prefix}-panel`, `{prefix}-form`, `{prefix}-name`, `{prefix}-word`, `{prefix}-submit`, `{prefix}-cancel`, `{prefix}-error`, `{prefix}-success`, `{prefix}-count`, `{prefix}-loading`, `{prefix}-load-error`, `{prefix}-retry`, `{prefix}-empty`, `{prefix}-list`, `{prefix}-row-{id}`, `{prefix}-edit-{id}`, `{prefix}-delete-{id}` |
| Слова сложности | `admin-word-panel`, `admin-word-form`, `admin-word-word`, `admin-word-mod`, `admin-word-submit`, `admin-word-cancel`, `admin-word-error`, `admin-word-success`, `admin-word-count`, `admin-word-loading`, `admin-word-load-error`, `admin-word-retry`, `admin-word-empty`, `admin-word-list`, `admin-word-row-{id}`, `admin-word-edit-{id}`, `admin-word-delete-{id}` |
| Веса модели | `admin-settings-panel`, `admin-settings-invariant`, `admin-settings-active-count`, `admin-settings-action-error`, `admin-settings-action-success`, `admin-settings-error`, `admin-settings-success`, `admin-settings-loading`, `admin-settings-load-error`, `admin-settings-retry`, `admin-settings-empty`, `admin-settings-list`, `admin-settings-row-{id}`, `admin-settings-active-badge-{id}`, `admin-settings-edit-{id}`, `admin-settings-toggle-{id}`, `admin-settings-delete-{id}`, `admin-settings-form`, `admin-settings-name`, `admin-settings-weight-body`, `admin-settings-weight-equip`, `admin-settings-weight-level`, `admin-settings-is-active`, `admin-settings-submit`, `admin-settings-cancel` |
| Пользователи | `admin-users-panel`, `admin-users-error`, `admin-users-success`, `admin-users-count`, `admin-users-loading`, `admin-users-load-error`, `admin-users-retry`, `admin-users-empty`, `admin-users-list`, `admin-user-row-{id}`, `admin-user-current-role-{id}`, `admin-user-role-{id}`, `admin-user-save-{id}`, `admin-users-prev`, `admin-users-next`, `admin-users-page` |
| Упражнения | `admin-exercises-panel`, `admin-exercises-count`, `admin-exercises-loading`, `admin-exercises-load-error`, `admin-exercises-retry`, `admin-exercises-empty`, `admin-exercises-list`, `admin-exercise-row-{id}`, `admin-exercise-open-{id}`, `admin-exercises-prev`, `admin-exercises-next`, `admin-exercises-page`, `admin-exercise-detail-empty`, `admin-exercise-detail-loading`, `admin-exercise-detail-error`, `admin-exercise-detail-retry`, `admin-exercise-detail`, `admin-exercise-detail-title`, `admin-exercise-detail-close`, `admin-exercise-detail-features` |
| Аудит | `admin-audit-panel`, `admin-audit-filter-form`, `admin-audit-filter-action`, `admin-audit-filter-user`, `admin-audit-filter-status`, `admin-audit-filter-error`, `admin-audit-filter-submit`, `admin-audit-filter-reset`, `admin-audit-count`, `admin-audit-loading`, `admin-audit-load-error`, `admin-audit-retry`, `admin-audit-empty`, `admin-audit-list`, `admin-audit-row-{id}`, `admin-audit-status-{id}`, `admin-audit-prev`, `admin-audit-next`, `admin-audit-page` |

Сценарии:
1. Вкладки переключаются кликом или клавиатурой (стрелки влево/вправо, Home/End).
2. CRUD ограничений/инвентаря/слов: создание (`submit`) → `success` и новая строка в списке;
   редактирование (`edit-{id}`) → поля заполнены → сохранение; удаление (`delete-{id}`) → строка
   исчезает; повторный `DELETE` через API или после ручного обновления списка для несуществующего
   id → 404 (`detail: "Ресурс не найден"`), UI показывает `{prefix}-error`.
3. Конфликты 409: дубликат названия/слова, удаление используемого инвентаря («Body Only») —
   сообщение backend в `{prefix}-error` / `admin-word-error` / `admin-settings-action-error`.
4. Веса модели: `admin-settings-active-count` = `1`; создание профиля (неактивного/активного);
   активация (`toggle-{id}`) деактивирует остальные — в списке ровно один бейдж
   `admin-settings-active-badge-*`; попытка деактивировать/удалить активный профиль → 409 в
   `admin-settings-action-error`; удаление неактивного → успех.
5. Пользователи: смена роли через `admin-user-role-{id}` + `admin-user-save-{id}` → бейдж
   `admin-user-current-role-{id}` меняется; пагинация `admin-users-prev/next/page`.
6. Упражнения: `admin-exercise-open-{id}` → карточка `admin-exercise-detail` с заголовком,
   описанием и `admin-exercise-detail-features` (dl `dt`/`dd`); закрытие
   `admin-exercise-detail-close`.
7. Аудит: фильтры `action`, `user_id` (некорректный id → `admin-audit-filter-error`), `status`;
   `admin-audit-filter-reset` сбрасывает; у записей есть `<details>` payload.
8. Обзор: при `active_settings !== 1` показывается `admin-stats-settings-warning`.

## 10. ИИ-помощник (`/assistant`)

| Элемент | `data-testid` |
| --- | --- |
| Корень | `assistant-page` |
| Секции | `assistant-quickstart`, `assistant-tools`, `assistant-resources`, `assistant-prompts` (внутри resources), `assistant-inspector`, `assistant-examples`, `assistant-security` |
| Инструменты | `assistant-tool-request_safe_workout_plan`, `assistant-tool-find_exercise_replacement`, `assistant-tool-log_coaching_feedback`, `assistant-tool-register_injury_constraint` |
| Ресурсы/промпты | `assistant-resource-profile`, `assistant-resource-guidelines`, `assistant-resource-history`, `assistant-prompt-workout_consultation`, `assistant-prompt-exercise_troubleshooting`, `assistant-prompt-post_workout_debrief` |
| Примеры и код | `assistant-user-id`, `assistant-example-prompt-1`…`4`, `assistant-code-{prepare,stdio,http,docker,inspector-ui,inspector-cli,inspector-call,client-config,example-args}`, кнопки копирования `assistant-copy-{id}` |

Сценарии: страница доступна авторизованному пользователю (любая роль); отображает команды
запуска MCP по stdio/HTTP, Docker, MCP Inspector, список 4 tools / 3 resources / 3 prompts,
примеры промптов и раздел ограничений безопасности; кнопки копирования показывают «Скопировано».

## 11. Адаптивность, доступность, прочие проверки

- Брейкпоинты навигации: `< 1024px` — фиксированная нижняя навигация (5 ссылок, высота ≥ 44px)
  и `position: sticky` шапка; `≥ 1024px` — горизонтальная навигация в шапке, нижняя скрыта.
- Нет горизонтального скролла на ширинах 320, 375, 414, 768, 1024, 1280, 1440, 1920 для
  `/catalog`, `/generator`, `/history`, `/profile`, `/assistant`, `/admin` (вкладки), а также
  `/forgot-password`, `/reset-password` на 320px. Проверка:
  `document.documentElement.scrollWidth <= window.innerWidth + 1`.
- Все интерактивные элементы (`.btn`, `.chip`, `.slot-chip`, `.admin-tab`, `.icon-button`,
  `.mobile-nav__link`) имеют минимальную высоту/размер 44px; ссылки шапки/навигации — 44px.
- Модалка XAI: `role="dialog"`, `aria-modal="true"`, фокус на кнопке закрытия, закрытие Esc,
  возврат фокуса на кнопку-источник.
- Формы: `<label for>` ↔ `id`, `aria-invalid`, `aria-describedby`, `role="alert"` у ошибок,
  `aria-busy`/`role="status"` у загрузки, `aria-live` у счётчиков/статусов.
- `prefers-reduced-motion: reduce` отключает анимации/переходы (см. `globals.css`).
- Маршруты иконок/метаданных: `/favicon.ico`, `/apple-touch-icon.png`, `/icon-192.png`,
  `/icon-512.png`, `/logo.svg` отдаются с 200; `layout.tsx` подключает их через `metadata.icons`.

## 12. Рекомендации для Playwright

- Запускайте E2E против реального backend (локально `http://localhost:8000` + web
  `NEXT_PUBLIC_API_URL=http://localhost:8000` или Render). Для seed-администратора берите
  `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` из окружения backend, не храните пароли в репозитории.
- Уникальные email для регистрации генерируйте на прогон (`ui+<timestamp>@example.com`).
- Для сценария reset/confirm в локальном запуске backend читайте токен из dev-лога backend
  (см. п. 3), либо проверяйте UI до шага confirm, а confirm — API-запросом с токеном из лога.
- Не полагайтесь на порядок карточек в истории/списках без учёта сортировки backend; используйте
  `data-workout-id`/`data-workout-item-id` и динамические `data-testid` с id.
- Для проверки пустых состояний истории используйте свежего пользователя без тренировок.
