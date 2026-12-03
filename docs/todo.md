# todo — текущая задача (SBR)

> Один живой файл на текущую задачу. Ведётся по `.cursor/rules/sbr.mdc`. После REVIEW очищается до шаблона, итог — в `PROGRESS.md` («Сделано»).
> Памятки прошлых задач (`git show <хеш>:docs/todo.md`) — `docs/archive/todo-index.md`; закрыл задачу — дописать туда строку.

## Задача

11.11 — Волна B: стопер + напоминания + эскалация админам + **ступенчатые ограничения тренера** (комбо), без полного бана аккаунта.
База: 11.10 (`school_cash_sales`, due +2 раб. дня, deposit → settle).

## Файлы (ожидаемо)

- `drizzle/0023_school_cash_stopper.sql` + `scripts/rollback/0023_down.sql` + meta
- `docs/02-DATABASE.md` § 13 (`school_cash_sales`)
- `src/lib/server/db/schema/school-cash.ts`
- `src/lib/server/services/school/cash-stopper.ts` (+ test) — overdue debt, levels, cron remind/escalate
- `src/lib/server/services/school/cash-mail.ts` (+ i18n) — coach remind + admin escalate
- `src/lib/server/services/school/expire-packages.ts` — хук в `runSchoolDaily`
- `src/lib/server/services/school/cash-receive.ts` — отказ при cash-block
- `src/lib/server/services/school/coach-access.ts` / check-in — отказ при scan-block
- UI: `cabinet/school/coach` + `admin/school/cash` — бейдж/статус ограничений

## Не ломать

- Happy path 11.10: receive → confirm → paid/active → deposit → settle
- Пакет ученика `active`; «приду» / занятия ученика не режутся
- `school.manage` обходит ограничения тренера
- `runSchoolDaily` burn/package reminders; cron `CRON_SECRET`
- Удержание payroll — 11.13 (D), не здесь

## Проверка

- `npx vitest run src/lib/server/services/school/cash*.test.ts src/lib/server/services/school/check-in.test.ts`
- `npm run check` · `npm run lint`

## Риск

`high` — деньги, права тренера, cron, письма админам

## Читать

- `10-SCHOOL.md` § 2, § 3, § 9.2, § 13 (волна B) — автоблок в docs был бэклог; владелец для 11.11 снял
- `02-DATABASE.md` § 13 (`school_cash_sales`)
- `04-ROLES-PERMISSIONS.md` § 5.1 (`school.manage`)
- `zone-notes.md` § Школа

## Решения SPEC (владелец 2026-12-03)

1. Письма: **один раз в день due** — тренеру + всем active `admin`.
2. Эскалация: **всем** active admin.
3. Лестница **комбо** (единица = абонемент 6 = **15 000** AMD minor):
   - due прошёл → стопер (бейдж) + письма;
   - просрочка **или** долг ≥ **1×15 000** → стоп **новых наличных**;
   - просрочка **≥ 7 календарных дней** **или** долг ≥ **3×15 000** → стоп **сканер/ручная отметка**;
   - ученикам ходить можно; полный бан аккаунта — только руками админа.
4. Долг = сумма `amount_minor` продаж тренера: confirm есть, due ≤ now, `coach_deposited_at` null.
5. Снятие уровня — когда долг/просрочка ушли (после «положил»).
6. `school.manage` не режется лестницей.

## Migration Gate

**Миграция `0023_school_cash_stopper` — go получен (владелец: «ебашь / всё по плану»).**

### Что меняется
`school_cash_sales`: `coach_deposit_reminded_at`, `admin_escalated_at` (timestamptz null).

### Откат
`scripts/rollback/0023_down.sql`: DROP обеих колонок.

## Фазы

- [x] SPEC — решения зафиксированы; go на 0023
- [ ] RED
- [ ] GREEN
- [ ] REVIEW (волна B после GREEN)
