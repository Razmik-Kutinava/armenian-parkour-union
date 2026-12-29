# todo — текущая задача (SBR)

> Один живой файл на текущую задачу. Ведётся по `.cursor/rules/sbr.mdc`. После REVIEW очищается до шаблона, итог — в `PROGRESS.md` («Сделано»).

## Задача

Патч: Sentry parkour-am — повтор чтения при обрыве Neon и вычистка `params` из ошибок Drizzle.

## Файлы (ожидаемо)

- `src/lib/server/db/retry.ts`, `retry.test.ts`, `index.ts`
- `src/lib/monitoring/sentry.ts`, `sentry.test.ts`
- `fly.toml` — timeout проверки `/`

## Не ломать

1. INSERT/UPDATE при обрыве не повторять (деньги, баллы).
2. Уникальность и прочие SQL-ошибки — сразу наружу.
3. Гость без cookie сессии — без запроса в базу.
4. Письма и платежи по-прежнему без почты в Sentry.

## Проверка

```
npx vitest run src/lib/server/db/retry.test.ts src/lib/monitoring/sentry.test.ts
```

## Риск

`high`

## Читать

- `01` хостинг; zone-notes Деплой; `04` сессия на запросе

## Фазы

- [x] SPEC
- [x] RED
- [x] GREEN
- [x] CI: mailings types + audit preview then send
- [ ] push / CI status (не ждать CI)

## Готово, когда

1. SELECT при `server shutting down` / `CONNECTION_CLOSED` повторяется и проходит.
2. Запись при том же обрыве не повторяется.
3. В Sentry нет значений `params` (токен сессии, id).
4. Проверка Fly `/` не обрывается на холодном Neon (~7 с).
