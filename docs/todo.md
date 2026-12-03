# todo — текущая задача (SBR)

> Один живой файл на текущую задачу. Ведётся по `.cursor/rules/sbr.mdc`. После REVIEW очищается до шаблона, итог — в `PROGRESS.md` («Сделано»).
> Памятки прошлых задач (`git show <хеш>:docs/todo.md`) — `docs/archive/todo-index.md`; закрыл задачу — дописать туда строку.

## Задача

11.8 — главная: блок «Школа» + тарифы сверху; фестивальный hero снят с главного экрана (вариант A).

## Файлы (ожидаемо)

- `src/routes/[[lang=lang]]/(site)/+page.server.ts` — load published school products; SEO без fest-title как главного
- `src/routes/[[lang=lang]]/(site)/+page.svelte` — сверху школа+тарифы; без `FestAnnouncement` как первого экрана; ниже HeroSlider и секции
- `src/lib/components/site/home/HomeSchool.svelte` (новый) — заголовок «Школа паркура», лид, сетка тарифов, CTA в кабинет/регистрацию
- `src/lib/server/services/school/purchase-read.ts` — переиспользовать `listBuyableProducts` (или тонкий public-алиас)
- `src/lib/i18n/messages/{en,ru,hy}-home.ts` — ключи `home.school*`
- тест: рядом с home/school load или компонент-хелпер (`home.test.ts` / `+page` load-хелпер) — published видны, draft нет; порядок секций

## Не ломать

- Остальные блоки главной: HeroSlider, события, about, news, HomeSteps, HomeJoin
- Страницы/тексты фестиваля вне главного экрана (`*-fest`, «О нас», ассеты) — не вычищать
- Каталог/покупка в `/cabinet/school` (11.4–11.5): `listBuyableProducts`, статусы продуктов
- Админка продуктов / seed тарифов

## Проверка

- `npx vitest run src/lib/server/services/home.test.ts` (и новый тест зоны школы на главной, если отдельный файл)
- `npm run check` · `npm run lint`

## Риск

`low` (публичная вёрстка + read-only каталог; без платежей/прав/миграций)

## Читать

- `10` § 12, § 16 п.1 · `09` этап 11 задача 11.8 · `06` § 4.1 · `08` § 9 (главная) · `zone-notes` Школа (строка про главную) · `decisions` 2026-12-02 (вариант A)

## Решения SPEC

1. **Порядок главной:** (1) блок школы + тарифы → (2) обычный `HeroSlider` → (3) события / about / news / steps / join. `FestAnnouncement` с главной **убрать** (не переносить вниз); `ParkourVideo` уходит вместе с ним. Фестивальные маршруты/i18n/ассеты и тексты вне `/` не трогать.
2. **Тарифы:** `status=published` из `school_products` (`listBuyableProducts`), локализованный title, sessions, duration, цена. Пустой каталог — блок школы с лидом и CTA без сетки (не прятать весь блок).
3. **CTA:** ссылка в `/cabinet/school` (гость → логин по существующему redirect кабинета) или явная «Записаться» → register/login → school; отдельный публичный `/school` в A **не** заводить.
4. **SEO `/`:** не fest-title/poster; базовые `getSeoBase` title/description (или ключи `home.school*`). OG-картинка фестиваля с `/` снять.
5. **Кэш:** пока `school` → `[]` в admin-groups — либо без `cached` для продуктов на этом шаге, либо добавить группу и инвалидацию при save продукта (минимально; если трогаем cache — в том же GREEN).
6. **Не в 11.8:** права зоны 11.9, вычистка fest вне главной, отдельный `/school`, правка админки hero.

## Migration Gate

Не нужна.

## Фазы

- [x] SPEC
- [x] RED `1aba117`
- [x] GREEN `2f7e4e2`
- [ ] REVIEW (этапа / волны — позже)
