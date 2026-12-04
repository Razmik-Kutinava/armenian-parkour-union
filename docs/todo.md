# todo — текущая задача (SBR)

> Один живой файл на текущую задачу. Ведётся по `.cursor/rules/sbr.mdc`. После REVIEW очищается до шаблона, итог — в `PROGRESS.md` («Сделано»).
> Памятки прошлых задач (`git show <хеш>:docs/todo.md`) — `docs/archive/todo-index.md`; закрыл задачу — дописать туда строку.

## Задача

11.12 — волна C: заморозка (письмо → админ), ручное продление админом, автопродление срока по погоде, возврат занятий админом.

Источник: `09` 11.12; правила — `10` § 2 / 5.2–5.3 / 7.3 / 13 C; детали поведения из исходного ТЗ (ещё не перенесены в `10`) — **ждут «ок» владельца**, см. вопросы ниже.

## Файлы (ожидаемо)

- `src/lib/server/db/schema/school-packages.ts` + `school-schedule.ts` + enums + миграция `0024_*` + `scripts/rollback/0024_down.sql` + `02` § 13 — freeze-поля, `cancel_reason`, ledger-типы extend/freeze
- `src/lib/server/services/school/package-admin.ts` (+ test) — freeze/unfreeze, manual extend, session_return; право `school.manage` + audit
- `src/lib/server/services/school/weather-extend.ts` (+ test) — при отмене слота `weather` продлить `ends_at` ученикам с «приду»
- `src/lib/server/services/school/check-in.ts` / `attend-intent.ts` — отказ при активной заморозке
- `src/routes/admin/school/packages/` — поиск пакета ученика, действия C
- `src/lib/server/services/school/school-settings.ts` — `weather_extend_days` (default 3)

## Не ломать

- Один живой пакет: unique `pending|active` (+ `frozen`, если войдёт в enum) — нельзя купить второй
- Ledger append-only; списание сканом/`remaining_sessions` без регресса
- Cash-стопер / `deposit_hold` (11.10–11.11) не трогать
- Тренер **не** продлевает и не замораживает пакеты

## Проверка

- `npx vitest run src/lib/server/services/school/package-admin.test.ts src/lib/server/services/school/weather-extend.test.ts`
- `npm run check`

## Риск

`high` — схема/миграция, остатки занятий (`session_return`), права админа, сроки пакетов

## Читать

- `10` § 2 (заморозка), § 5.2–5.3, § 7.3 (погода), § 10 (журналы), § 13 C
- `02` § 13 — `school_packages`, `school_slots`, `school_ledger` / enums
- `04` § 5.1 — `school.manage`
- `zone-notes` § Школа

## Решения SPEC (предложено — ждать «ок»)

Из исходного ТЗ + решения владельца «заморозка письмом админу»:

1. **Заморозка** — только админ (`school.manage`); в ЛК ученика кнопки нет (письмо вне системы). Одна на пакет, 1–14 дней. Пока заморожен: скан и «приду» запрещены. `ends_at` сдвигается на фактическую длительность при снятии / истечении. Поля на пакете (без нового статуса): `frozen_at`, `frozen_until` (+ ledger `package_freeze` / `package_unfreeze`). Разовое без `ends_at` — заморозка не применяется.
2. **Ручное продление** — админ +N дней к `ends_at` active-пакета с `ends_at`, причина обязательна; ledger `package_extend_manual` + audit. Тренер не может.
3. **Автопродление по погоде** — отмена слота с `cancel_reason = weather` → всем с активным «приду» на слот и active-пакетом с `ends_at` прибавить N дней (`site_settings.school.weather_extend_days`, default **3**); ledger `package_extend_weather`; идемпотентно на `(package_id, slot_id)`; если уже был ручной weather-extend на пакет — skip. Перенос слота пакеты не трогает (как сейчас).
4. **Возврат занятий** — админ +K к `remaining_sessions` (K≥1, не выше `sessions_count`), ledger уже есть `session_return`; `exhausted` → снова `active` при remaining>0; audit.

## Migration Gate

**План `0024_school_exceptions` (черновик до «go»):**
- enum `school_ledger_type` += `package_freeze`, `package_unfreeze`, `package_extend_manual`, `package_extend_weather`
- `school_packages`: `frozen_at`, `frozen_until` timestamptz null; check `frozen_until > frozen_at` или оба null
- `school_slots`: `cancel_reason` text null (`weather` | `other` — валидация в коде)
- seed/settings: `weather_extend_days: 3` в `site_settings.school`
- откат: `scripts/rollback/0024_down.sql` (drop columns; enum values в PG не удаляем — как `school_package` у payment_kind)

**Без «go» миграцию не писать/не применять.**

## Блокеры

Ответы владельца на вопросы в `questions.md` (блок 11.12) + «go» на миграцию. До этого RED не начинать.

## Фазы

- [x] SPEC (стоп: вопросы + Migration Gate)
- [ ] RED
- [ ] GREEN
- [ ] push / CI status
