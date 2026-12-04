# todo — текущая задача (SBR)

> Один живой файл на текущую задачу. Ведётся по `.cursor/rules/sbr.mdc`. После REVIEW очищается до шаблона, итог — в `PROGRESS.md` («Сделано»).
> Памятки прошлых задач (`git show <хеш>:docs/todo.md`) — `docs/archive/todo-index.md`; закрыл задачу — дописать туда строку.

## Задача

**11.15a Unique phone** — нормализация E.164 + один телефон на живой аккаунт; пробное не выдаётся без телефона (анти-абьюз). Волна F, первый кусок.

Решения (план 11.15a):
- Хранение: E.164 с `+` (`+37491123456`); без `+` и country=`AM` → `+374`.
- Partial unique на `users.phone` WHERE phone IS NOT NULL AND deleted_at IS NULL.
- Профиль: phone необязателен; школа: `schoolReady` → `phone_required` без телефона.
- `guardian_phone` — нормализовать, без unique.
- Конфликт записи → `phone_taken`. Soft-delete освобождает номер.

Миграция **0026** (не 0024 — занята exceptions): backfill normalize → коллизии: телефон у более старого, у остальных NULL → partial unique. Откат: drop index. Ждать «go».

## Файлы (ожидаемо)

- `src/lib/validation/auth.ts` (+ test) — normalizePhone / ужесточить phone
- `src/lib/server/services/cabinet/profile.ts` (+ test) — normalize + phone_taken
- `src/lib/server/services/users/edit.ts` (+ test) — то же для админа
- `src/lib/server/services/school/eligibility.ts` (+ trial) — phone_required
- `src/lib/server/db/schema/users.ts` + `drizzle/0026_users_phone_unique.sql` + `scripts/rollback/0026_down.sql`
- i18n: `auth.error.phoneTaken` / school phone_required (en/hy/ru)

## Не ломать

- Выдача пробного при email+birth (+ guardian ≤12) **с** телефоном — как сейчас.
- Профиль без телефона всё ещё сохраняется (school trial не выдаётся).
- Soft-deleted пользователь не блокирует тот же телефон новому.
- Shop/delivery phone и site contacts — отдельные поля, не unique users.

## Проверка

- `npx vitest run src/lib/validation/auth.test.ts src/lib/server/services/cabinet/profile.test.ts src/lib/server/services/users/edit.test.ts src/lib/server/services/school/eligibility.test.ts src/lib/server/services/school/trial.test.ts`
- `npm run check`

## Риск

`high` — миграция + PII (phone) + profile/users services.

## Читать

- `10` § 2 (Unique phone), § 6.1 пробное, § 15 бэклог
- `02` § 1 `users` (phone)
- `03` § 13 несовершеннолетние (guardian_phone — не unique)
- plan 11.15a

## Фазы

- [x] SPEC
- [ ] RED
- [ ] GREEN
- [ ] push / CI status

## Migration Gate (0026)

**Меняется:** backfill `users.phone` → E.164; дубликаты среди живых → NULL у младших; `CREATE UNIQUE INDEX users_phone_live_key ON users (phone) WHERE phone IS NOT NULL AND deleted_at IS NULL`.

**Откат:** `DROP INDEX IF EXISTS users_phone_live_key` (`scripts/rollback/0026_down.sql`). Данные после backfill не откатываем (нормализация обратима не нужна).

**Aпрув:** «implement the plan» = **go** на 0026 (номер сдвинут с 0024 → 0026: 0024/0025 заняты школой).
