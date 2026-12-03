# todo — текущая задача (SBR)

> Один живой файл на текущую задачу. Ведётся по `.cursor/rules/sbr.mdc`. После REVIEW очищается до шаблона, итог — в `PROGRESS.md` («Сделано»).
> Памятки прошлых задач (`git show <хеш>:docs/todo.md`) — `docs/archive/todo-index.md`; закрыл задачу — дописать туда строку.

## Задача

11.9 — права и тесты зоны: тренер без сертификата/группы не сканирует; членство не требуется; ledger append-only.

## Файлы (ожидаемо)

- `src/lib/server/services/school/coach-access.ts` — `assertCoachSlot` / `isSchoolCoach` (живой `trainer` + группа; админ ок)
- `src/lib/server/services/school/coach-access.test.ts` — нет серта / чужой слот / истёкший серт; `isSchoolCoach` без группы = false
- `src/lib/server/services/school/check-in.ts` + `check-in.test.ts` — скан/manual отказывают при `forbidden` (без серта / чужая группа)
- `src/lib/server/services/school/zone-rights.test.ts` (новый) — ученик без `memberships` проходит trial / «приду» / purchase ready; ledger UPDATE/DELETE → append-only
- `src/lib/server/db/school-schema.test.ts` — уже есть append-only; зонный тест может переиспользовать тот же инвариант или сослаться
- при дыре в коде — точечный фикс в `coach-access` / `check-in` / `eligibility` (без новых permissions-кодов)

## Не ломать

- Рабочий скан назначенного тренера с живым `trainer` и ручная отметка (11.6)
- Админ (`school.manage`) сканирует любой слот
- Покупка/пробное/«приду» по `schoolReady` (email, возраст, опекун) — без требования членства
- Триггеры append-only `school_ledger` (миграция 0020); исправление — только `reversal`

## Проверка

- `npx vitest run src/lib/server/services/school/coach-access.test.ts src/lib/server/services/school/check-in.test.ts src/lib/server/services/school/zone-rights.test.ts`
- `npm run check` · `npm run lint`

## Риск

`high` (права доступа тренера/админа к скану; зона авторизации кабинета школы)

## Читать

- `10` § 2 (членство/тренер-права), § 8.3, § 10, § 11, § 16 п.8–9
- `09` этап 11 задача 11.9
- `04` § 5.1 (`school.manage`), § 5.2–5.3
- `zone-notes` Школа (тренер = серт + группа; членство не нужно; ledger append-only)

## Решения SPEC

1. **Тренер скана:** отказ если нет живого сертификата `trainer` **или** слот чужой группы (`assertCoachSlot` → `forbidden`); то же для `checkInByToken` / `checkInManual`. Админ с `school.manage` — ок.
2. **Без группы:** `isSchoolCoach` = false (нет published-группы на себя) → ЛК `/cabinet/school/coach` 403; скана своих слотов нет. Тест на `isSchoolCoach` + отказ check-in на чужой слот.
3. **Членство:** сервисы школы не читают `memberships`; тесты с юзером без строк членства — trial / attend-intent / `schoolReady`/`order` путь ok (п. 16.9).
4. **Ledger:** UPDATE/DELETE `school_ledger` запрещены триггером; зонный тест фиксирует инвариант. Сервисы только `insert` (+ `reversal` при будущих правках). В A не добавлять delete/update API.
5. **Не в 11.9:** волна B наличные, новые permission-коды, правка `04` матрицы кабинета (кроме факта уже есть `school.manage`), UI главной.

## Migration Gate

Не нужна.

## Фазы

- [x] SPEC
- [x] RED `192513f`
- [x] GREEN `f1229df`
- [ ] REVIEW (этапа / волны — позже)
