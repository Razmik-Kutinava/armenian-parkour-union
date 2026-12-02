# todo — текущая задача (SBR)

> Один живой файл на текущую задачу. Ведётся по `.cursor/rules/sbr.mdc`. После REVIEW очищается до шаблона, итог — в `PROGRESS.md` («Сделано»).
> Памятки прошлых задач (`git show <хеш>:docs/todo.md`) — `docs/archive/todo-index.md`; закрыл задачу — дописать туда строку.

## Задача

11.1 — схема БД школы: enums, таблицы волны A, `payment_kind = school_package`, откат SQL, перенос в `02`. **go получен; GREEN.**

## Файлы (ожидаемо)

- `src/lib/server/db/schema/enums.ts` — новые enum + `payment_kind` += `school_package`
- `src/lib/server/db/schema/school.ts` — `training_places`, `school_products`, `school_groups`
- `src/lib/server/db/schema/school-schedule.ts` — `school_slot_templates`, `school_slots`, `school_attend_intents`
- `src/lib/server/db/schema/school-packages.ts` — `school_packages`, `school_trials`, `school_ledger`, `school_guardian_confirmations`
- `src/lib/server/db/schema/index.ts` — export
- `drizzle/0020_school.sql` + `scripts/rollback/0020_down.sql`
- `src/lib/server/db/school-schema.test.ts` — RED/GREEN проверки ограничений
- `docs/02-DATABASE.md` — § enum + § 13 Школа; `docs/10-SCHOOL.md` § 14 — ссылка на `02`

## Не ломать

- Существующие `payment_kind` / платежи членства, донатов, event_fee
- Федеральные `consents` (родитель <18 для событий) — параллельно, не смешивать
- `events` / регистрации — слоты школы отдельные таблицы
- Append-only чужих журналов (`points_ledger`, `perk_redemptions`, …)

## Проверка

- `npx vitest run src/lib/server/db/school-schema.test.ts`
- `npm run check` · `npm run lint`

## Риск

`high` (миграция + enum платежей + append-only ledger + ПДн опекуна)

## Читать

- `10` § 2, § 5–10, § 14 · `09` этап 11 задача 11.1 · `02` соглашения + § 4 payments · `zone-notes` Школа

## Решения SPEC (зафиксировать в схеме)

1. **Тренер на группе:** колонка `school_groups.trainer_user_id` (без `school_group_coaches` в A).
2. **Продукты:** `school_product_kind` = `single` | `package`; число занятий и срок — колонки (каталог правится в админке).
3. **Родитель ≤12:** отдельная `school_guardian_confirmations` (email-ссылка), не `consents` (другой порог и флоу).
4. **Платёж:** `payment_kind` += `school_package`; связь только `school_packages.payment_id` → `payments` (колонку в `payments` не добавляем).
5. **Один pending|active:** partial unique index на `school_packages(user_id)` where status in (`pending`,`active`).
6. **Пробное:** одно на пользователя (`school_trials.user_id` unique).
7. **Ledger:** append-only + `forbid_append_only_change`; исправление — `reversal` + `reversal_of_id`.
8. **Настройки:** ключ `site_settings.school` — в seed/11.2, не в этой миграции.
9. **QR-токены:** не храним (HMAC/TTL в коде позже) — таблицы нет.

## Migration Gate

**Миграция:** `drizzle/0020_school.sql`

**Добавить enums:**
- `school_product_kind`: `single`, `package`
- `school_package_status`: `pending`, `active`, `exhausted`, `expired`, `cancelled`
- `school_slot_kind`: `regular`, `open_free`
- `school_ledger_type`: `package_purchase`, `payment_confirmed`, `package_cancelled`, `session_scan`, `session_manual`, `session_return`, `package_burn`, `trial_issued`, `trial_consumed`, `open_free_attend`, `attend_repeat`, `reversal`

**ALTER:** `payment_kind` ADD VALUE `school_package` (откатом значение **не** удаляется — как у `points_reason` в 0018).

**Таблицы (кратко):**
| Таблица | Суть |
|---|---|
| `training_places` | title jsonb, address text, status content_status, sort_order |
| `school_products` | code unique, kind, title, sessions_count, duration_days null, amount_minor, currency, status, sort_order |
| `school_groups` | title, trainer_user_id, default_place_id null, status |
| `school_slot_templates` | group_id, place_id, trainer_user_id, weekday 0–6, start_time, duration_minutes, kind, capacity null, status |
| `school_slots` | template_id null, group/place/trainer, starts_at/ends_at, kind, capacity null, cancelled_at, rescheduled_from_id |
| `school_attend_intents` | user_id, slot_id, cancelled_at; unique live (user, slot) |
| `school_packages` | user, product_id, snapshot полей продукта, status, remaining, starts/ends, payment_id; partial unique pending\|active |
| `school_trials` | user unique, issued/expires/consumed_at, consumed_slot_id |
| `school_ledger` | user, type, delta_sessions, package/trial/slot/payment refs, comment, reversal_of_id, created_by; append-only |
| `school_guardian_confirmations` | user, guardian_name/email, token_hash unique, expires, confirmed_at |

**Откат:** `scripts/rollback/0020_down.sql` — DROP TABLES (ledger→…→places) + DROP новых TYPE; `school_package` в `payment_kind` остаётся. Только по «go» владельца после того, как код таблицы не читает.

**Деструктивного:** нет (только CREATE / ADD VALUE).

**Применение после «go»:** `npm run db:migrate` на `parkour_dev` (прод — с деплоем этапа).

## Фазы

- [x] SPEC
- [x] RED `fb364e5`
- [x] GREEN `3962de5`
- [ ] REVIEW (этапа / волны — позже)
