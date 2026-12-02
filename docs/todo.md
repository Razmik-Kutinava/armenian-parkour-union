# todo — текущая задача (SBR)

> Один живой файл на текущую задачу. Ведётся по `.cursor/rules/sbr.mdc`. После REVIEW очищается до шаблона, итог — в `PROGRESS.md` («Сделано»).
> Памятки прошлых задач (`git show <хеш>:docs/todo.md`) — `docs/archive/todo-index.md`; закрыл задачу — дописать туда строку.

## Задача

11.5 — кабинет ученика: тарифы/остаток, QR, календарь слотов, «приду», история списаний.

## Файлы (ожидаемо)

- `src/lib/server/services/school/attend-intent.ts` (+ test) — «приду» / отмена; гейт `schoolReady`; capacity; до `starts_at`
- `src/lib/server/services/school/pupil-qr.ts` (+ test) — динамический HMAC-токен + SVG; TTL из `site_settings.school`
- `src/lib/server/services/school/slots-cabinet.ts` (+ test по необходимости) — ближайшие слоты + свои intents + место/группа/тренер
- `src/lib/server/services/school/ledger-read.ts` (+ test) — своя история списаний (`school_ledger`)
- `src/routes/[[lang=lang]]/(site)/cabinet/school/+page.server.ts` (+ svelte / i18n) — расширить 11.4: остаток/пробное, QR, календарь, «приду», история

## Не ломать

- Покупка пакета 11.4 (`orderSchoolPackage`, каталог, реквизиты, заглушка карты)
- `schoolReady` / пробное / опекун 11.3 — «приду» только при `ok`
- Append-only `school_ledger` и unique live `school_attend_intents` / `school_packages`
- Скан тренером / ручная отметка / списание сессии — не 11.5 (11.6); в 11.5 только выдача QR + verify-хелпер

## Проверка

- `npx vitest run src/lib/server/services/school/attend-intent.test.ts src/lib/server/services/school/pupil-qr.test.ts src/lib/server/services/school/ledger-read.test.ts`
- `npm run check` · `npm run lint`

## Риск

`normal` (сервер ЛК, свои данные; QR-токен; без платежей/ролей/миграций; списание сессий — не трогаем)

## Читать

- `10` § 5.2–5.3, § 7.3–7.4, § 8.1–8.2, § 16 п.5 · `09` этап 11 задача 11.5 · `02` § 13 `school_attend_intents` / `school_slots` / `school_ledger` · `zone-notes` Школа

## Решения SPEC

1. **Страница:** расширить `/cabinet/school` (не новый маршрут): блок живого пакета/пробного (остаток, срок), QR, календарь слотов с «приду», история списаний. Покупка 11.4 остаётся.
2. **«Приду»:** `setAttendIntent(db, userId, slotId)` / `cancelAttendIntent`. Только `schoolReady === ok`; слот не отменён и `starts_at > now`; soft-cancel `cancelled_at`; unique live (`user_id`,`slot_id`); при `capacity != null` — число живых intents &lt; capacity; **не** списывает и **не** пишет ledger. Членство не нужно. Пакет/пробное для «приду» не обязательны (проверка entitlement — при скане в 11.6).
3. **Календарь:** ближайшие неотменённые `school_slots` в горизонте `site_settings.school.slot_horizon_days` (default 14); место/группа/имя тренера; свои живые intents; кнопки «приду» / «отменить» до старта.
4. **QR:** без таблицы; HMAC (секрет приложения) `{userId, exp}`; TTL `qr_ttl_seconds` (seed 60); SVG через существующий `qrSvg`; UI с автообновлением; `verifyPupilQr` для 11.6. Контекст в UI: active package / живое пробное / подсказка open_free — без скана.
5. **История списаний:** свои строки `school_ledger` типов `session_scan` | `session_manual` | `trial_consumed` | `open_free_attend` | `attend_repeat` | `session_return` | `package_burn` (и `reversal` к ним), новые сверху. Пусто до 11.6 — ок.
6. **Не в 11.5:** скан/ручная отметка (11.6), сгорание/письма (11.7), главная (11.8), наличные (B), миграции, админ-экспорт ledger.

## Migration Gate

Не нужна (таблица `school_attend_intents` уже в `0020_school`).

## Фазы

- [x] SPEC
- [x] RED `1c660c8`
- [x] GREEN `2df8b3f`
- [ ] REVIEW (этапа / волны — позже)
