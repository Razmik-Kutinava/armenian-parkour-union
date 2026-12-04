# todo — текущая задача (SBR)

## Задача

**11.15b** автоограничение тренера (деньги): при `cashBlocked` запрет `confirmPayout` / `markPayoutPaid`; лестница 11.11 уже режет cash/scan; полный бан — нет.

## Файлы (ожидаемо)

- `services/school/payout.ts` (+ test) — gate `cash_hold`
- `admin/school/payouts/+page.server.ts` (+ i18n) — ошибка
- `cash-stopper.test.ts` — снятие hold после deposit (если ещё нет)
- docs: `10`, `PROGRESS`, `zone-notes`, `09`

## Не ломать

- Лестница cash→scan (15k / 7д / 45k) как в 11.11
- Draft payout и cancel при hold — можно
- Withhold в расчёте остаётся
- Учеников не режем

## Проверка

- `npx vitest run src/lib/server/services/school/payout.test.ts src/lib/server/services/school/cash-stopper.test.ts`
- `npm run check`

## Риск

`high` — деньги/выплаты

## Читать

- plan F 11.15b; decisions 2026-12-03; `cash-stopper.ts` levels

## Фазы

- [x] SPEC
- [x] RED
- [x] GREEN
- [x] push / CI status
