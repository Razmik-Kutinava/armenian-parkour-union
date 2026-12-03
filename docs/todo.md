# todo — текущая задача (SBR)

> Один живой файл на текущую задачу. Ведётся по `.cursor/rules/sbr.mdc`. После REVIEW очищается до шаблона, итог — в `PROGRESS.md` («Сделано»).
> Памятки прошлых задач (`git show <хеш>:docs/todo.md`) — `docs/archive/todo-index.md`; закрыл задачу — дописать туда строку.

## Задача

11.7 — сгорание пакетов и письма-минимум: остаток 2, 14/3 дня до `ends_at`, день сгорания, предложение пакета после списания пробного.

## Файлы (ожидаемо)

- `src/lib/server/db/schema/school-packages.ts` + миграция `0021_*` + `scripts/rollback/0021_down.sql` + строка в `docs/02-DATABASE.md` § 13 — колонки идемпотентности напоминаний
- `src/lib/server/services/school/expire-packages.ts` (+ test) — `active` + `ends_at ≤ now` → `expired`, ledger `package_burn` (delta = −remaining), remaining → 0, письмо «сгорело»
- `src/lib/server/services/school/reminders.ts` (+ test) — письма: remaining=2; 14 и 3 дня до `ends_at` (claim колонки → send)
- `src/lib/server/services/school/school-mail.ts` — тексты писем (i18n RU/HY/EN), ссылка в `/cabinet/school`
- `src/lib/server/services/school/check-in.ts` (+ test) — после `trial_consumed` письмо «купить пакет» (best-effort / claim)
- `src/routes/api/cron/school/+server.ts` + `.github/workflows/cron.yml` — ежедневный POST рядом с memberships
- i18n: `*-school.ts` ключи `mail.school_*`

## Не ломать

- Append-only `school_ledger` (сгорание — одна `package_burn`, без UPDATE/DELETE старых строк)
- Check-in / coach / purchase / payment effects — контракты 11.4–11.6
- Unique live package (`pending|active`); `exhausted` не трогать сгоранием
- Разовое с `ends_at` null — без time-reminders и без burn по сроку
- Существующие cron (`memberships`, `certificates`, …) и `CRON_SECRET`

## Проверка

- `npx vitest run src/lib/server/services/school/expire-packages.test.ts src/lib/server/services/school/reminders.test.ts src/lib/server/services/school/check-in.test.ts`
- `npm run check` · `npm run lint`

## Риск

`high` (миграция, ledger `package_burn`, cron, письма, остаток/статус пакета)

## Читать

- `10` § 5.2–5.4, § 6.1, § 16 п.7 · `09` этап 11 задача 11.7 · `02` § 13 `school_packages`/`school_ledger` · `zone-notes` Школа · образец `memberships/reminders.ts` + `daily.ts` + `/api/cron/memberships`

## Решения SPEC

1. **Сгорание (cron):** `status=active` и `ends_at ≤ now` (есть срок): в транзакции → `expired`, `remaining_sessions=0`, ledger `package_burn` с `delta_sessions = −было`, `packageId`, `createdBy=null`. Уже `expired`/`exhausted` — пропуск. Повтор cron идемпотентен. Письмо «сгорело» + CTA купить — после коммита (как membership: ошибка send только в лог).
2. **Напоминания (cron, тот же daily):** (а) `active` + `remaining_sessions=2` + не отмечено; (б) `active` + `ends_at` в окне 14д / 3д (как membership: узкое окно, 3д раньше 14д). Claim колонки до send. Разовые без `ends_at` — только (а), если remaining=2.
3. **После пробного:** в `checkIn` после успешного `trial_consumed` — письмо с предложением пакета (ссылка `/cabinet/school`). Пробное одноразово → повторного списания нет; маркер на trial (`offer_mailed_at`) — claim до send, чтобы retry cron/повторный путь не дублировал (если письмо только из check-in — колонка всё равно для явной идемпотентности при тестах/ретраях).
4. **Тексты:** служебные шаблоны через i18n (`mail.school_*`), языки профиля ученика — как `school_guardian` / membership. UI «шаблоны в админке» и HTML-конструктор — **не** в 11.7 (бэклог `10` § 15).
5. **Cron:** новый `POST /api/cron/school` + шаг в суточном job `cron.yml` (09:00 Ереван), `cronAccess` + `CRON_SECRET`. Не смешивать с memberships.
6. **Не в 11.7:** заморозка/продление (C), наличные (B), главная 11.8, права зоны 11.9, офлайн, маркетинг-рассылки, истечение неиспользованного пробного письмом (дата уже режет доступ; отдельного статуса/письма в A нет).

## Migration Gate

**Нужна.** План `0021_school_reminders` (имя уточнить при RED):

| Изменение | Зачем |
|---|---|
| `school_packages.reminded_remaining_2_at timestamptz null` | идемпотентность письма «осталось 2» |
| `school_packages.reminded_14_at timestamptz null` | за 14 дней до `ends_at` |
| `school_packages.reminded_3_at timestamptz null` | за 3 дня до `ends_at` |
| `school_trials.offer_mailed_at timestamptz null` | идемпотентность письма после списания пробного |

Откат: `DROP COLUMN` этих четырёх (`scripts/rollback/0021_down.sql`). Данных не удаляет. Enum/`package_burn` уже есть в `0020`.

**«go» получен** — применена на `parkour_dev`.

## Фазы

- [x] SPEC
- [x] RED `ad172f5`
- [x] GREEN `a852fab`
- [ ] REVIEW (этапа / волны — позже)
