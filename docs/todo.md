# todo — текущая задача (SBR)

> Один живой файл на текущую задачу. Ведётся по `.cursor/rules/sbr.mdc`. После REVIEW очищается до шаблона, итог — в `PROGRESS.md` («Сделано»).
> Памятки прошлых задач (`git show <хеш>:docs/todo.md`) — `docs/archive/todo-index.md`; закрыл задачу — дописать туда строку.

## Задача

11.13 — волна D: именованные налоги/ставки с версиями; расчёт выплаты; заглушки договора/акта; удержания за невнесенные наличные.

## Файлы (ожидаемо)

- `schema/school-payouts.ts` + `0025_school_payouts` + `scripts/rollback/0025_down.sql` — схема
- `services/school/tax-rates*.ts`, `coach-rates*.ts`, `payout*.ts` + тесты — расчёт/CRUD
- `/admin/school/{tax-rates,payouts}` (+ nav) — админка
- кабинет тренера: заглушки договора/акта + просмотр своих расчётов
- `02` § 13 — канон таблиц после «go»

## Не ломать

- `school_cash_sales` ladder (receive→confirm→deposit→settle); стопер/`deposit_hold`
- ledger школы append-only; `payments` / `school_package` эффекты
- тренер без `school.manage` не правит ставки/не подтверждает выплату
- суммы только целые `amount_minor` + валюта

## Проверка

- `npx vitest run src/lib/server/services/school/payout*.test.ts src/lib/server/services/school/tax-rates*.test.ts`
- `npm run check`

## Риск

`high` (деньги/удержания + миграция + audit)

## Читать

- `10` § 2 (формулы налогов, юр-заглушки) / § 9.2 (удержание при выплате) / § 13 D / § 15
- `02` § 13 (`school_cash_sales`) · `04` § 5.1 (`school.manage`) · `07` § 12 п. 3
- zone-notes § Школа (11.10–11.12) · `questions.md` этап 11 (налоги/договор)

## Решения SPEC

Приняты владельцем 2026-12-04 («го»).

1. Gross = явки (`session_scan`/`session_manual`, слот тренера) × ставка/занятие.
2. Налоги: `rate_bps` + версии; пустой seed; Σ от gross, floor.
3. Удержание: unsettled cash (нет `admin_confirmed`); снимок при confirm, без auto-settle.
4. `draft→confirmed→paid` (+ `cancelled`); деньги вне системы; HTML-заглушки.
5. Права: `school.manage` пишет; тренер — read own.

## Migration Gate

`0025_school_payouts` — **go** получен 2026-12-04. Откат `scripts/rollback/0025_down.sql`.

## Фазы

- [x] SPEC
- [x] RED
- [x] GREEN
- [x] push / CI status
