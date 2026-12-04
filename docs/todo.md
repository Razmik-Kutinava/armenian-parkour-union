# todo — текущая задача (SBR)

> Один живой файл на текущую задачу. Ведётся по `.cursor/rules/sbr.mdc`. После REVIEW очищается до шаблона, итог — в `PROGRESS.md` («Сделано»).
> Памятки прошлых задач (`git show <хеш>:docs/todo.md`) — `docs/archive/todo-index.md`; закрыл задачу — дописать туда строку.

## Задача

11.12 — волна C: заморозка, ручное продление, автопродление по погоде, возврат занятий.

## Файлы (ожидаемо)

- `package-admin.ts` / `weather-extend.ts` + тесты — сервисы C
- `0024_school_exceptions` + rollback — схема
- `check-in` / `attend-intent` / `expire-packages` — freeze gates
- `/admin/school/packages` + coach cancel — UI
- `school-settings` — `weather_extend_days`

## Не ломать

- Один живой пакет; ledger append-only; cash-стопер; тренер не freeze/extend

## Проверка

- `npx vitest run src/lib/server/services/school/package-admin.test.ts src/lib/server/services/school/weather-extend.test.ts`
- `npm run check`

## Риск

`high`

## Читать

- `10` § 2 / 5.2–5.3 / 7.3 / 13 C · `02` § 13 · `04` § 5.1 · zone-notes § Школа

## Решения SPEC

Приняты владельцем 2026-12-04 («го»).

## Migration Gate

`0024` — go получен; применена на parkour_dev.

## Фазы

- [x] SPEC
- [x] RED
- [x] GREEN
- [ ] push / CI status
