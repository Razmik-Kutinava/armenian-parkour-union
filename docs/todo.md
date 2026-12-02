# todo — текущая задача (SBR)

> Один живой файл на текущую задачу. Ведётся по `.cursor/rules/sbr.mdc`. После REVIEW очищается до шаблона, итог — в `PROGRESS.md` («Сделано»).
> Памятки прошлых задач (`git show <хеш>:docs/todo.md`) — `docs/archive/todo-index.md`; закрыл задачу — дописать туда строку.

## Задача

11.4 — покупка пакета/разового: один pending|active; реквизиты; ручное подтверждение админом → active; заглушка карты.

## Файлы (ожидаемо)

- `src/lib/server/services/school/purchase.ts` (+ test) — заказ: `schoolReady` → продукт → один live → `payments` pending `manual` + `school_packages` pending + ledger `package_purchase`
- `src/lib/server/services/school/purchase-read.ts` — каталог / live-пакет для кабинета
- `src/lib/server/services/school/payment-effects.ts` (+ test) — `paid` → active/`starts_at`/`ends_at`/ledger `payment_confirmed`; `cancelled`/`refunded` → package `cancelled` + ledger
- `src/lib/server/services/payments/effects.ts` — подключить `school_package` в `paymentEffects`
- `src/routes/[[lang=lang]]/(site)/cabinet/school/+page.server.ts` (+ svelte) — каталог, заказ переводом, реквизиты + назначение, заглушка карты
- i18n: ключи кабинета школы / покупки / заглушки карты (en/ru/hy)
- `src/lib/validation/int-field.ts` — CI: school form без `server_only_import` через `events`

## Не ломать

- Онлайн-платежи членства/доната/`event_fee` и `startOnlinePayment` / VPOS — не трогать сценарии
- `confirmPaymentManually` / `recordManualPayment` контракт (комментарий, audit `payment.confirm_manual`)
- `schoolReady` / пробное / опекун 11.3 — гейт покупки только через `ok`
- Unique `school_packages_one_live_key` и append-only `school_ledger`

## Проверка

- `npx vitest run src/lib/server/services/school/purchase.test.ts src/lib/server/services/school/payment-effects.test.ts`
- `npm run check` · `npm run lint`

## Риск

`high` (платежи / побочные эффекты `school_package`, деньги, активация пакета)

## Читать

- `10` § 5.1–5.3, § 9.1, § 16 п.4 · `09` этап 11 задача 11.4 · `02` § 13 `school_packages` / `school_ledger` · `07` § 3, § 9–10 · `zone-notes` Школа + Платежи

## Решения SPEC

1. **Заказ (волна A):** только перевод. `orderSchoolPackage(db, userId, productId, locale)` при `schoolReady === ok`, продукт `published` не удалён; сумма/валюта/срок/занятия — снимок с продукта на сервере. Создаёт `payments` (`kind=school_package`, `provider=manual`, `status=pending`, `expires_at = now + payment_wait_minutes`, `locale`) + `school_packages` (`pending`, `remaining_sessions = sessions_count`, `payment_id`) + ledger `package_purchase` (`delta_sessions=0`). Без `startOnlinePayment` / VPOS.
2. **Один live:** partial unique уже в БД. Повторный заказ при живом `pending|active` → отказ `already_active` (если есть pending того же продукта и платёж ещё `pending` и не истёк — вернуть существующий `reused`, без второй строки). Другой продукт при живом — отказ.
3. **Реквизиты:** в ЛК после заказа — `site_settings.requisites` + назначение (ФИО + короткий id платежа/заказа). Карта — только UI-заглушка «скоро», без провайдера.
4. **Подтверждение:** существующий `confirmPaymentManually` → `paymentEffects.school_package.paid`: пакет `active`, `starts_at=now`, `ends_at = duration_days ? starts+days : null` (разовое — null), `remaining_sessions` без изменения (= sessions), ledger `payment_confirmed`. Членство федерации не требуется.
5. **Отмена/возврат:** `cancelled` (expire cron или админ) — пакет `pending` → `cancelled` + ledger `package_cancelled`; `refunded` — `pending|active` → `cancelled` + ledger (сессии деньгами не возвращаем автоматически, `10` § 9.3). Письмо refund — уже через `withRefundLetter`.
6. **Не в 11.4:** QR/«приду»/скан/история списаний (11.5–11.6), сгорание и письма остатка (11.7), наличные через тренера (B), главная (11.8), миграции.

## Migration Gate

Не нужна (схема 0020 уже на `parkour_dev`).

## Фазы

- [x] SPEC
- [x] RED `b357767`
- [x] GREEN `c149bef`
- [ ] REVIEW (этапа / волны — позже)
