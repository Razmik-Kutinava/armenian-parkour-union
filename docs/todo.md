# todo — текущая задача (SBR)

> Один живой файл на текущую задачу. Ведётся по `.cursor/rules/sbr.mdc`. После REVIEW очищается до шаблона, итог — в `PROGRESS.md` («Сделано»).
> Памятки прошлых задач (`git show <хеш>:docs/todo.md`) — `docs/archive/todo-index.md`; закрыл задачу — дописать туда строку.

## Задача

11.2 — админка школы: места, продукты (+ seed тарифов), группы (тренер только с живым `trainer`), шаблоны слотов, разворот ближайших слотов; `site_settings.school`; право `school.manage`.

## Файлы (ожидаемо)

- `src/lib/server/auth/permissions.ts` (+ `docs/04-ROLES-PERMISSIONS.md` § 5.1) — `school.manage`: admin
- `src/lib/server/services/school/` — CRUD мест/продуктов/групп/шаблонов + `expand-slots` (idempotent)
- `src/routes/admin/school/` — `/places`, `/products`, `/groups`, `/templates` (+ list/new/[id])
- `src/lib/server/seed/school-products.ts` + `seed/settings.ts` — тарифы + ключ `school`
- `src/lib/server/admin/nav.ts` + i18n school-admin / audit — меню «Школа»
- `tests/e2e/admin-access-map.ts` + audit-map — новое право и коды журнала
- `src/lib/server/cache/admin-groups.ts` — группы кеша для `/admin/school/*`

## Не ломать

- Право `training.*` / раздел «Обучение» (портал курсов) — не смешивать со школой
- Живой сертификат: назначение тренера на группу без `liveCertificateOf(..., 'trainer')` — отказ
- Существующие платежи / `payment_kind` / seed ключей `site_settings` (новые ключи — `onConflictDoNothing`)
- Карты `admin-access-map` / `admin-audit-map`: новый раздел сразу в обе

## Проверка

- `npx vitest run src/lib/server/services/school src/lib/server/auth/permissions.test.ts src/lib/server/seed`
- `npm run check` · `npm run lint`

## Риск

`high` (новое право `school.manage` + audit + серверные формы админки)

## Читать

- `10` § 5.1, § 7, § 16 п.2 · `09` этап 11 задача 11.2 · `02` § 13 (places/products/groups/templates/slots + `site_settings.school`) · `04` § 5.1 · `zone-notes` Школа · паттерн: `donation-purposes` / `volunteer/partners`

## Решения SPEC

1. **Право:** `school.manage` → только `admin` (как `volunteer.manage`); в GREEN вместе с `04` § 5.1.
2. **Маршруты:** `/admin/school/places|products|groups|templates` — список / new / `[id]`; слоты — результат разворота (просмотр у шаблона или отдельный список без ручного CRUD one-off в A).
3. **Seed продуктов** (`status: published`):

| code | kind | sessions | duration_days | amount_minor (AMD) |
|---|---|---|---|---|
| `single` | single | 1 | null | 3000 |
| `package_6` | package | 6 | 30 | 15000 |
| `package_8` | package | 8 | 45 | 20000 |
| `package_12` | package | 12 | 60 | 25000 |

4. **`site_settings.school`:** `{ slot_horizon_days: 14, open_free_default_capacity: null, qr_ttl_seconds: 60 }` — горизонт из `10` § 7.3; capacity null = без лимита; QR TTL запас под 11.5/11.6.
5. **Группа:** `trainer_user_id` обязателен; отказ без живого сертификата `trainer` (`liveCertificateOf`); смена тренера — та же проверка.
6. **Шаблон:** при create/update со `status: published` — вызов разворота; archived/draft — новые слоты не плодить.
7. **Разворот:** идемпотентно по `(template_id, starts_at)` в сервисе (уникального индекса в БД нет); копирует group/place/trainer/kind/capacity; timezone Ереван для weekday+time → `starts_at`.
8. **Audit:** `school_place|school_product|school_group|school_slot_template`.create|update (и при необходимости `.expand`).
9. **Не в 11.2:** покупка пакетов, «приду», QR/сканер, письма, главная, confirm оплаты, миграции.

## Migration Gate

Не нужна (схема 0020 уже на `parkour_dev`).

## Фазы

- [x] SPEC
- [x] RED `e8b8840`
- [x] GREEN `f7697ae`
- [ ] REVIEW (этапа / волны — позже)
