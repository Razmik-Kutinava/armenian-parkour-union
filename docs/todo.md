# todo — текущая задача (SBR)

> Один живой файл на текущую задачу. Ведётся по `.cursor/rules/sbr.mdc`. После REVIEW очищается до шаблона, итог — в `PROGRESS.md` («Сделано»).
> Памятки прошлых задач (`git show <хеш>:docs/todo.md`) — `docs/archive/todo-index.md`; закрыл задачу — дописать туда строку.

## Задача

11.3 — школа и возраст: пробное 30 дней после email (+ родитель ≤12); запрет «приду»/покупки до апрува родителя.

## Файлы (ожидаемо)

- `src/lib/server/services/school/eligibility.ts` (+ test) — возраст ≤12, `schoolReady` / отказ для «приду» и покупки
- `src/lib/server/services/school/trial.ts` (+ test) — идемпотентная выдача `school_trials` (30 дней)
- `src/lib/server/services/school/guardian.ts` (+ test) — запрос/подтверждение `school_guardian_confirmations` (token hash)
- `src/lib/server/services/school/guardian-mail.ts` — письмо опекуну со ссылкой
- `src/routes/[[lang=lang]]/(site)/school/guardian-confirm/+page.server.ts` (+ svelte) — публичная ссылка из письма
- хуки вызова `ensureSchoolTrial` / `requestSchoolGuardian`: `verify-email`, `complete-profile` (и при необходимости cabinet profile update)
- i18n: ключи страницы и `mail.school_guardian.*` (en/ru/hy)

## Не ломать

- Федеральные согласия `consents` / `03` § 13 для &lt;18 (события, членство) — не смешивать со школьным опекуном
- Better Auth verify/reset — не ломать `verifyEmail` / `completeProfile` happy-path
- Unique `school_trials.user_id` и append-only ledger — не трогать
- Админка школы 11.2 (`school.manage`, CRUD) — без регрессий

## Проверка

- `npx vitest run src/lib/server/services/school`
- `npm run check` · `npm run lint`

## Риск

`high` (данные ≤12 / опекун, токены в письме, гейты покупки и «приду»)

## Читать

- `10` § 4, § 6.1, § 8.1, § 16 п.3 · `09` этап 11 задача 11.3 · `02` § 13 `school_trials` / `school_guardian_confirmations` · `03` § 13 (не ломать федеральное) · `zone-notes` Школа

## Решения SPEC

1. **Порог школы:** `ageOn(birthDate, today) <= 12` → нужен `school_guardian_confirmations` с `confirmed_at`; с 13 — школьный опекун не нужен. Федеральный `<18` / `consents` не трогаем.
2. **`schoolReady(db, userId)`** (единый гейт): `ok` | `email_unverified` | `birth_date_missing` | `guardian_required` | `user_blocked`. `ok` обязателен для «приду» и покупки пакета (сервисы 11.4/11.5 вызывают тот же гейт; в 11.3 — тесты на отказ).
3. **Пробное:** `ensureSchoolTrial` только при `schoolReady === ok` и ещё нет строки; `issued_at = now`, `expires_at = now + 30d`; идемпотентно (unique user). Не выдавать до апрува ≤12.
4. **Опекун:** данные из профиля (`guardianName` / `guardianEmail`); письмо со ссылкой; токен `randomBytes(32)` base64url, в БД только sha256 hex (как cashier); TTL **7 суток**; повторная отправка — новый ряд + новый токен (старые неподтверждённые просто истекают). Подтверждение — публичный `GET/POST` `/school/guardian-confirm?token=` → `confirmed_at` → `ensureSchoolTrial`.
5. **Когда слать / выдавать:** после `completeProfile` (и update профиля с birthDate), если email verified и ≤12 без confirm — `requestSchoolGuardian`; если ≥13 и verified — `ensureSchoolTrial`. После `verifyEmail` при известном `userId` (сессия) — то же. Лениво: любой вызов `schoolReady`/`ensure` не шлёт письмо сам.
6. **Не в 11.3:** UI покупки/«приду»/QR/кабинет школы, списание пробного, письмо после списания, миграции, админка опекунов.

## Migration Gate

Не нужна (таблицы 0020 уже на `parkour_dev`).

## Фазы

- [x] SPEC
- [x] RED `64d937b`
- [x] GREEN `71f4fdb`
- [ ] REVIEW (этапа / волны — позже)
