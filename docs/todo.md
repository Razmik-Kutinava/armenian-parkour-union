# todo — текущая задача (SBR)

> Один живой файл на текущую задачу. Ведётся по `.cursor/rules/sbr.mdc`. После REVIEW очищается до шаблона, итог — в `PROGRESS.md` («Сделано»).

## Задача

Ручные корректировки выплат школы — GREEN.

## Файлы (ожидаемо)

- `drizzle/0027_school_payout_manual.sql`, `scripts/rollback/0027_down.sql`
- `src/lib/server/db/schema/school-payouts.ts`
- `src/lib/server/services/school/{payout-adjustments,payout-calc,payout-draft,payout}.ts`
- `src/routes/admin/school/payouts/*`, cabinet coach payouts, i18n

## Не ломать

1. Авто-расчёт без ручных строк — как раньше.
2. Confirm cash snapshot + cash_hold.
3. Без конструктора формул/писем.
4. Ручные строки только при draft.

## Проверка

```
npx vitest run src/lib/server/services/school/payout-adjustments.test.ts src/lib/server/services/school/payout.test.ts
```

PASS 6/6. Миграция `0027` на `parkour_dev` применена.

## Риск

`high`

## Читать

- `10` формулы налогов; `02` school_payouts; zone-notes Школа

## Фазы

- [x] SPEC
- [x] RED
- [x] GREEN
- [x] push / CI status (не ждать CI)

## Готово, когда

1. Draft + manual lines → totals/audit — да.
2. Без строк — как раньше — да.
3. UI 3 слота kind/amount/comment — да.
