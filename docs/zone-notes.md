# Заметки по зонам

> Межзадачные правила и контракты: что вызывать, чего нельзя, где лежит, что осталось владельцу. Статус задач — в `PROGRESS.md`, здесь только то, что нужно другим задачам.
> Читать **только раздел зоны**, которую трогает задача: `Grep` `^## ` → `Read` с `offset`/`limit`. Целиком не читать.
> Новая межзадачная заметка — сюда, в раздел своей зоны, а в «В работе» `PROGRESS.md` — только статус. Ничего не удалять: устарело — перенести в `docs/archive/done-stage-N.md` при `/trim`.
> GREEN-история закрытых этапов 5–10 и старые деплой-логи — в `archive/done-stage-N.md` § «Заметки zone-notes» (перенос 2026-12-03).

## Оглавление

Школа (этап 11) · Волонтёрство · Обучающий портал · Видео и магазин · Экзамены и сертификаты · Регистрации и события · Согласия и приватные файлы · Баллы · Платежи · Кабинет · Контент и админка · Деплой и прод

## Школа (этап 11)

- Источник правды — `docs/10-SCHOOL.md`; план задач — `09` этап 11 (волны A–F).
- 11.1 GREEN: миграция `0020_school` на `parkour_dev`; схема `schema/school.ts` + `school-schedule.ts` + `school-packages.ts`; откат `scripts/rollback/0020_down.sql`; канон `02` § 13; `payment_kind.school_package` откатом не снимается. Прод — Deploy этапа.
- Решения: тренер = колонка на группе; продукты `single`|`package`; опекун ≤12 = `school_guardian_confirmations` (не `consents`); один pending|active — partial unique; пробное — unique user; QR без таблицы; `site_settings.school` — seed в 11.2.
- 11.2 GREEN: право `school.manage` (admin); `/admin/school/{places,products,groups,templates}`; seed `school_products` + `site_settings.school` (`slot_horizon_days: 14`, `qr_ttl_seconds: 60`); группа/шаблон — только с живым `trainer`; разворот слотов идемпотентно при save published-шаблона (`expand-slots`, Ереван).
- 11.3 GREEN: `schoolReady` / `ensureSchoolTrial` / `requestSchoolGuardian`+`confirmSchoolGuardian`; хуки `syncSchoolAccess` после verify-email / complete-profile / cabinet profile / admin `confirmEmail`; страница `/school/guardian-confirm`; TTL токена 7д; порог ≤12; федеральные `consents` не трогали.
- 11.4 GREEN: `orderSchoolPackage` (pending package + `payments` manual pending, `expires_at` = `payment_wait_minutes`); reuse того же продукта; отказ при другом live. Эффекты `schoolPackageEffects` в `paymentEffects`: `paid` → active/`starts_at`/`ends_at` + ledger `payment_confirmed`; `cancelled`/`refunded` → package `cancelled`. Кабинет `/cabinet/school` — каталог, реквизиты, назначение, заглушка карты. Confirm — существующий `confirmPaymentManually`.
- 11.5 GREEN: `/cabinet/school` — QR (`issuePupilQr` / `verifyPupilQr`, HMAC + `BETTER_AUTH_SECRET`, TTL `school.qr_ttl_seconds`), календарь (`listCabinetSlots`), «приду» (`setAttendIntent` / `cancelAttendIntent`, capacity, без ledger), история (`listOwnSessionLedger`).
- 11.6 GREEN: `/cabinet/school/coach` + `[slotId]`; `assertCoachSlot` (живой trainer на слоте или `school.manage`); `checkInByToken` / `checkInManual` → ledger; повтор → `attend_repeat`; камера только `permissions-policy: camera=(self)` на слоте; BarcodeDetector + токен, без новых npm.
- 11.7 GREEN: миграция `0021_school_reminders` (`reminded_remaining_2_at` / `_14` / `_3`, `offer_mailed_at`); `runSchoolDaily` → burn `package_burn` + reminders; `POST /api/cron/school` в суточном `cron.yml`; после `trial_consumed` — `mailTrialOffer`; письма i18n `mail.school_*`, не UI шаблонов. Откат `scripts/rollback/0021_down.sql`.
- Членство федерации для школы не требуется; платежи пакетов — `school_package`, в A только перевод + ручное подтверждение (VPOS не ждём).
- Тренер школы: живой сертификат `trainer` + назначение на группу; UI сканера — кабинет, не админка.
- Журнал операций школы — отдельный append-only ledger; `audit_log` — права и опасные действия админа.
- Главная (A): блок школы + тарифы сверху; фестивальный hero снять; прочие тексты фестиваля не трогать.
- 11.8 GREEN: `/` — `HomeSchool` + `listHomeSchoolProducts` сверху, затем `HeroSlider` и секции `06` § 4.1; `FestAnnouncement` с главной убран (ассеты/`*-fest` не трогали); SEO `/` — `home.school.*`, без fest OG.
- 11.9 GREEN: зонные тесты — `assertCoachSlot`/`isSchoolCoach` (истёкший серт, без published-группы); check-in `forbidden` без серта/чужой слот; trial/«приду»/order без `memberships`; `school_ledger` UPDATE/DELETE → append-only (`zone-rights.test.ts`). Прод-код прав не меняли. e2e `home`/`i18n`/`csp` — школа вместо fest-hero.
- 11.10 GREEN: `school_cash_sales` (0022); тренер `receiveCashSale` (любой schoolReady; `provider=cash`) → письмо/ЛК confirm → `paid`+пакет active + due +2 раб.дня Yerevan → `markCashDeposited` → админ `confirmCashSettled` (`/admin/school/cash`). Audit: `school_cash.receive|pupil_confirm|deposit|settle`.
- 11.11 GREEN: `0023` stamps `coach_deposit_reminded_at`/`admin_escalated_at`; `runCashStopperDaily` в `runSchoolDaily` — письмо тренеру + всем admin один раз; лестница (единица 15 000): overdue → стопер+стоп новых cash; ≥7д или ≥3×15k → `deposit_hold` на сканер (`assertCoachSlot`); учеников не режем; `school.manage` обходит. Админ `/admin/school/cash` — список open/overdue.
- 11.12 GREEN: `0024_school_exceptions` — `frozen_at`/`frozen_until`, `cancel_reason`, ledger freeze/extend; админ `/admin/school/packages`; тренер cancel weather/other на слоте → авто +N (`weather_extend_days` default 3) пакетам с «приду»; skip при `package_extend_manual` comment `weather:%`; одна заморозка 1–14д; `session_return` + revive exhausted; откат `scripts/rollback/0024_down.sql` (enum values не снимать).
- 11.13: `0025_school_payouts` — tax/coach rate versions, payouts, withhold snapshots; gross = session_scan|manual на слотах тренера × ставка; налог Σ floor(gross×bps/10000) на дату конца периода; удержание = unsettled cash (нет admin_confirmed), без auto-settle; `/admin/school/{tax-rates,payouts}`; ЛК `/cabinet/school/coach/{payouts,contract,act}` заглушки; откат `0025_down.sql`.
- 11.14 (волна E) — **бэклог**: банковской выписки нет; не стартовать `/spec` без образца CSV/Excel. Суть: импорт → сопоставление с платежами → расхождения → выгрузка бухгалтеру (`questions.md`).
- 11.15a GREEN: `0026_users_phone_unique` — E.164 normalize (`validation/phone`), partial unique `users_phone_live_key`, `schoolReady` → `phone_required`, conflict `phone_taken` (cabinet/admin); `guardian_phone` без unique; откат `0026_down.sql`.
- 11.15b: confirm/paid payout → `cash_hold` если `getCoachCashRestriction.cashBlocked`; draft/cancel можно; hold снимается после deposit (computed).
- 11.15c: `/admin/school/funnel` + `schoolFunnel` сегменты; `funnelSegmentUserIds` для рассылок.
- 11.15d: IndexedDB очередь сканов (`scan-offline-queue`) на `CoachScanner`; flush при `online`.
- 11.15e: `/admin/school/mailings` HTML+text → Resend по сегменту; sanitize; rate `marketingBlastPerAdmin`; audit `school_marketing.send`. Send только после preview stamp; e2e audit сначала `?/preview`.
- Каталог § 5.1: seed `onConflictDoNothing`; рассинхрон чинить `syncSeedSchoolProducts` / `npx tsx scripts/sync-school-catalog.ts` только после `go` (не трогает чужие codes). Главная: карточка → `/cabinet/school?product=<code>`.
- Выплаты: draft принимает `manual_adjustments` (tax|withhold|other + amount + comment); totals = авто + ручные; `other_minor`; audit в `school_payout.draft`; миграция `0027` / откат `0027_down.sql`.
- Не смешивать с событием федерации (`events`) без явной задачи: слоты школы — свои таблицы.

## Волонтёрство

- Этап 10 закрыт. Полные заметки — `archive/done-stage-10.md` § «Заметки zone-notes».
- Контракты: `perk_redemptions` append-only (отмена — новой строкой); токены кассира/книжки — только хеши; право `volunteer.manage`; кеш `volunteer: []` (проверка/PDF/кабинет не через `cached()`); блокировки книжки: участник → книжка; видимые плюшки — `perks-visible.ts`.

## Обучающий портал

- Этап 9 закрыт. Полные заметки — `archive/done-stage-9.md` § «Заметки zone-notes».
- Контракты: страницы портала — с `openPortal`; сдавать только при `preview === false`; завершение курса — только `course-complete.ts` `completeCourse`; порядок блокировок: сначала `course_access`, потом попытка/отправка; скрытие задания может завершить курс (`setTaskHidden` + deps mail).

## Видео и магазин

- Этап 7 закрыт. Полные заметки — `archive/done-stage-7.md` § «Заметки zone-notes».
- Контракты: баллы за видео — `awardPoints` в транзакции одобрения; заказ — `placeOrder` / отмена через `order-cancel` под блокировкой строки; кеш витрины `shop`; при публичном показе видео — группа кеша `videos`.

## Экзамены и сертификаты

- Этап 6 закрыт. Полные заметки — `archive/done-stage-6.md` § «Заметки zone-notes».
- Живой хвост: заявка на экзамен из кабинета (`exam_applications` /0019) — на проде; ждёт owner-checks § этап 6.
- Контракты: `users.level` пишут только `certificates/issue.ts` и `memberships/activate.ts`; PDF — приватный бакет + `certificate-assets`; публичная проверка `/certificate/{token}` — без лишних ПДн.

## Регистрации и события

- Этап 5 закрыт. Полные заметки — `archive/done-stage-5.md` § «Заметки zone-notes».
- Контракты: регистрация — только `services/registrations`; перевод из очереди — `waitlist-admission` / `promotionRefusal`; эффекты оплаты участия — `event_fee` в `paymentEffects`; гонки коммитят в `parkour_dev` (не звать `releaseExpiredHolds` внутри них).

## Согласия и приватные файлы

- `/cabinet/documents`, `/admin/consents`; файлы — `r2Private` (`R2_PRIVATE_BUCKET`). Для допуска — `hasValidConsent(db, userId, 'parental')`.
- Прод: бакет `parkour-private`; без секрета на Fly несовершеннолетние не регистрируются. Локально без `R2_PRIVATE_BUCKET` загрузка «недоступна».

## Баллы

- Пишет **только** `services/points` (`appendEntry` / `awardPoints` / `adjustPoints` / `reverseEntry`). Записи журнала не удалять — ошибка обратной записью.
- Тесты с правилами — `setRules` + `LOCK TABLE`; seed правил не удалять. Гонки оставляют мягко удалённых `t-race-*` в `parkour_dev`.

## Платежи

- Новый онлайн-платёж — только `startPayment` / сценарии взноса и доната; сумма на сервере; подтверждение — `applyProviderStatus` (не внутри чужой tx); эффекты — `paymentEffects[kind]`; провайдер — `providerById` / `onlineProvider(db)`.
- 3.13 VPOS: код готов, ждёт банк; модуль выключен без `PAYMENT_VPOS_*`; `PAYMENT_PROVIDER=vpos`; вебхук `/api/webhooks/vpos`; AMD `amountMinor` — открытый вопрос (`questions.md`; в коде ×100).
- Известное VPOS: `partially_refunded` / `disputed` только лог; USD/EUR выкл.; отмена тоже на `/payment/success`; `merchantOrderId` в вебхуке не сверяется.
- Пакеты школы — `school_package` (в волне A — manual/cash, не VPOS). Полные заметки этапа 3 — `archive/done-stage-3.md`.

## Кабинет

- Фото публично — только при `users.show_avatar` (+ для team: взрослый или согласие `privacy`); город — `show_city` (пока нигде не выводится).
- Удаление: запрос — `cabinet/deletion.ts`; исполнение — `users/deletion.ts` (admin). Обезличивание email — потом. Открытые регистрации/заказы удалённого автоматом не снимаются.

## Контент и админка

- Новое действие/страница админки — сразу в `admin-audit-map.ts` и `admin-access-map.ts`.
- Публичная загрузка — `cached([группы], …)`; новый раздел админки — в `cache/admin-groups.ts`.
- Rich text: форма — `RichTextEditor`, сервер — только `richTextSchema(R2_PUBLIC_URL)`; расширение — и в `sanitize.ts`.
- Картинки медиатеки на сайте — `mediaPhoto` / `mediaThumb` / `coverOrPlaceholder` с `sizes`.
- Дашборд: новый счётчик — в `COUNTERS` (`attention.ts`) с правом и ссылкой.
- Исторические заметки 1–2 / 8.x — `archive/done-stage-8.md` § «Заметки zone-notes».

## Деплой и прод

- Заголовки — `security-headers.ts`; маршрут может задать свой (не перезаписывается). CSP: новый внешний хост — сначала в `csp.config.ts`. `form-action` включает `checkout.vpos.am` — проверить в песочнице 3.13.
- Sentry: DSN пуст — выкл.; важное — `console.warn`/`error`; source maps только из Deploy. Drizzle `params:` в тексте ошибки вычищается (`scrubQueryParams`).
- Почта: только `createMailer` / `letterHtml`; новое письмо — просто `Mail`.
- Neon: прод `parkour_app` (Fly), dev `parkour_dev_app` (`.env`); новый объект — под ролью своей базы. Обрыв SELECT (`server shutting down`, `CONNECTION_CLOSED`) — `withReadRetry` в `db/index.ts`; запись не повторяется.
- UptimeRobot 60 мин; частые пинги будят Neon CU. Старые логи деплоев — `archive/done-stage-8.md`.
