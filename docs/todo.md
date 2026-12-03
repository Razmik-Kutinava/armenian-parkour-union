# todo — текущая задача (SBR)

> Один живой файл на текущую задачу. Ведётся по `.cursor/rules/sbr.mdc`. После REVIEW очищается до шаблона, итог — в `PROGRESS.md` («Сделано»).
> Памятки прошлых задач (`git show <хеш>:docs/todo.md`) — `docs/archive/todo-index.md`; закрыл задачу — дописать туда строку.

## Задача

11.10 — Волна B: наличные через тренера (happy path).  
Мэтчинг: тренер «получил» → ученик confirm → пакет `active` → внесение на счёт федерации за 2 раб. дня (тренер «положил» → админ «вижу на счету»).  
Стопер / напоминания / эскалация — **11.11**. Расписание «2 раза в неделю пн–вс» — не про срок внесения.

## Файлы (ожидаемо)

- `src/lib/server/db/schema/school-cash.ts` (+ export в schema index) — таблица `school_cash_sales`
- `drizzle/0022_school_cash.sql` + `scripts/rollback/0022_down.sql` + meta — Migration Gate
- `docs/02-DATABASE.md` § 13 — канон таблицы (после go)
- `src/lib/server/services/school/cash-receive.ts` (+ test) — тренер: ученик + продукт
- `src/lib/server/services/school/cash-confirm.ts` (+ test) — confirm ученика → paid/active + due
- `src/lib/server/services/school/cash-deposit.ts` (+ test) — тренер «положил», админ «на счету»
- `src/lib/server/services/school/cash-days.ts` (+ test) — +2 рабочих дня Asia/Yerevan
- `src/routes/.../cabinet/school/coach/**` — UI приёма / «положил»
- `src/routes/...` confirm (письмо + ЛК) + mail i18n
- админ: подтверждение внесения (минимальный UI / список)

## Не ломать

- Волна A: перевод + `confirmPaymentManually` → пакет active; один live `pending|active`
- `school_ledger` append-only; `schoolPackageEffects` без двойной активации
- Права: живой `trainer` + ≥1 published-группа (или `school.manage`); админку денег школы тренеру не открывать
- Членство федерации для школы не требовать

## Проверка

- `npx vitest run src/lib/server/services/school/cash*.test.ts src/lib/server/services/school/purchase.test.ts src/lib/server/services/school/payment-effects.test.ts`
- `npm run check` · `npm run lint`

## Риск

`high` — платежи / активация пакета / деньги у тренера до внесения

## Читать

- `10-SCHOOL.md` § 5.2–5.3, § 9.2, § 11, § 13 (волна B)
- `02-DATABASE.md` § 4 (`payments`), § 13
- `07-PAYMENTS.md` § 9, § 5
- `04-ROLES-PERMISSIONS.md` § 5.1 (`school.manage`); тренер = серт+группа
- `zone-notes.md` § Школа, § Платежи

## Решения SPEC (владелец 2026-12-03)

1. **Мэтчинг:** тренер в ЛК (ученик + тариф) → «наличные получены»; ученик сразу confirm «отдал»; оба сошлись → ок.
2. **Confirm:** письмо со ссылкой + кнопка в `/cabinet/school`.
3. **Кому:** любой `schoolReady` ученик; замена в чужой группе — тоже можно принять оплату (не только «свои» группы).
4. **Пакет:** `active` и ходить можно **сразу после confirm ученика**; дальше косяки внесения — на тренере.
5. **Платёж:** `kind=school_package`, `provider=cash`; `paid` в момент confirm ученика (те же `schoolPackageEffects`).
6. **Внесение:** за **2 рабочих дня** (Пн–Пт, `Asia/Yerevan`, без праздников) на счёт федерации.
7. **Закрытие денег:** тренер жмёт «положил» → админ, видя сумму на счету, подтверждает → цикл наличных settled.
8. **Не в 11.10:** стопер/напоминания (11.11); правило «2 тренировки в неделю» — про календарь, не про due.

## Migration Gate

**Миграция `0022_school_cash` — нужен «go».**

### Что меняется
Новая таблица `school_cash_sales` (без новых enum; ledger types не трогаем — активация через существующий `payment_confirmed`):

| Поле | Смысл |
|---|---|
| coach_user_id, pupil_user_id | кто принял / кто ученик |
| package_id, payment_id | unique FK на пакет и платёж |
| amount_minor, currency | снимок |
| token_hash, token_expires_at | confirm по ссылке |
| pupil_confirmed_at | мэтчинг закрыт учеником |
| deposit_due_at | due = confirm + 2 раб. дня |
| coach_deposited_at | тренер «положил» |
| admin_confirmed_at, admin_confirmed_by | админ «вижу на счету» |

Индексы: pupil (открытые), coach (открытые due), token_hash unique.  
`provider` в `payments` — text `cash` (enum не нужен).

### Откат
`scripts/rollback/0022_down.sql`: `DROP TABLE school_cash_sales`; строку `0022` убрать из `__drizzle_migrations` / meta — **только по «go»**. Данные продаж наличных теряются (на dev ок; на прод — до первых продаж B).

### После «go»
RED → схема/SQL → GREEN → migrate на `parkour_dev`.

## Фазы

- [x] SPEC — решения зафиксированы; go на 0022 получен
- [x] RED
- [x] GREEN
- [ ] REVIEW (волна B — после 11.11 или по решению владельца)
