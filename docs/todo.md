# todo — текущая задача (SBR)

> Один живой файл на текущую задачу. Ведётся по `.cursor/rules/sbr.mdc`. После REVIEW очищается до шаблона, итог — в `PROGRESS.md` («Сделано»).
> Памятки прошлых задач (`git show <хеш>:docs/todo.md`) — `docs/archive/todo-index.md`; закрыл задачу — дописать туда строку.

## Задача

11.6 — кабинет тренера: свои группы/слоты, сканер (камера), ручная отметка, результат скана.

## Файлы (ожидаемо)

- `src/lib/server/services/school/coach-access.ts` (+ test) — живой `trainer` + свои группы/слоты; админ `school.manage` — любой слот
- `src/lib/server/services/school/check-in.ts` (+ test) — QR/`verifyPupilQr` и manual → списание + ledger; повтор → `attend_repeat`
- `src/routes/[[lang=lang]]/(site)/cabinet/school/coach/+page.server.ts` (+ svelte) — список групп/слотов тренера
- `src/routes/[[lang=lang]]/(site)/cabinet/school/coach/[slotId]/+page.server.ts` (+ svelte / Scanner) — «приду», камера, ручная отметка; `Permissions-Policy: camera=(self)` только здесь
- i18n: ключи coach / scan / manual (en/ru/hy)

## Не ломать

- Ученик `/cabinet/school` (11.5): QR, «приду», покупка — не трогать контракты
- `verifyPupilQr` / HMAC / TTL — только потреблять
- Append-only `school_ledger`; unique live intents/packages
- Глобальный `Permissions-Policy` `camera=()` — не ослаблять сайт целиком (только заголовок маршрута слота)

## Проверка

- `npx vitest run src/lib/server/services/school/check-in.test.ts src/lib/server/services/school/coach-access.test.ts`
- `npm run check` · `npm run lint`

## Риск

`high` (списание в ledger, право через сертификат/группу, персональные данные, Permissions-Policy камеры)

## Читать

- `10` § 8.3–8.4, § 11, § 16 п.5–6,8 · `09` этап 11 задача 11.6 · `zone-notes` Школа (11.5 → 11.6)

## Решения SPEC

1. **Доступ:** не `user_role`. `assertCoachSlot(db, actor, slotId)`: слот не отменён; actor = `slot.trainerUserId` **и** живой сертификат `trainer`, **или** `school.manage`. Без сертификата / чужой слот → отказ (критерий 8).
2. **ЛК:** `/cabinet/school/coach` — свои published-группы и ближайшие слоты; `/cabinet/school/coach/[slotId]` — список live «приду», сканер, ручная отметка. Ссылка в меню кабинета или со страницы школы — только если есть доступ тренера (живой cert + ≥1 группа) или admin.
3. **Списание (`checkIn`)** в транзакции: уже есть debit на слот (`session_scan`|`session_manual`|`trial_consumed`|`open_free_attend`) → ledger `attend_repeat`, delta 0, без повторного списания. Иначе по приоритету: active package `remaining>0` → −1, при 0 статус `exhausted`, ledger `session_scan`|`session_manual`; иначе живое пробное → `trial_consumed` + `consumed_at`/`consumed_slot_id` (и на `regular`, и на `open_free`); иначе слот `open_free` → `open_free_attend` delta 0; иначе `no_balance`. `createdBy` = actor. Членство не требуется. «Чужой группы» = чужой **слот** (п.1), не требование «приду» для списания.
4. **QR:** action/`+server` принимает token → `verifyPupilQr` → `checkIn(..., 'scan')`. Камера: `BarcodeDetector` + fallback поле ввода токена; **без новых npm-библиотек**. На `+page.server` слота: `setHeaders({ 'permissions-policy': 'camera=(self)' })` — глобальный запрет не менять.
5. **Ручная:** ученик из списка «приду» или поиск по имени/email (uuid/email); причина из списка (`qr_failed`|`network`|`other`) → comment; ledger `session_manual`.
6. **Не в 11.6:** наличные B, сгорание/письма 11.7, главная 11.8, офлайн, ослабление «чужой группы», миграции.

## Migration Gate

Не нужна.

## Фазы

- [x] SPEC
- [x] RED `17eaafd`
- [x] GREEN `3097036`
- [ ] REVIEW (этапа / волны — позже)
