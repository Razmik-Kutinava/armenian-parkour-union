# PROGRESS: Журнал проекта

> Живой документ, только текущее состояние. Лимит — **80 строк**; больше — `/trim` (`.cursor/commands/trim.md`).
> В начале сессии читается целиком. Межзадачные заметки — `docs/zone-notes.md` (только раздел своей зоны). История — `docs/archive/`, вопросы — `docs/questions.md`, решения — `docs/decisions.md`.
> Остальные документы в `/docs` агент не правит без явной просьбы (кроме файлов, которые пишет `/trim`).

## Сводка

Сайт на https://parkour.am (Fly `fra`, Neon, R2, Resend, CI). Этапы 0–2, 4–10 закрыты; 3 — хвост 3.13 VPOS; **11** — A+B owner-checks; C: `/spec 11.12` ждёт ответов + «go» миграции.

## Статус

| Параметр | Значение |
|---|---|
| Текущий этап | 11 — A+B owner-checks; C SPEC блокирован |
| Последнее обновление | 2026-12-04, SPEC 11.12 |
| База REVIEW этапа | `903a762` (после REVIEW волны B + CI) |
| Ветка | `master` |
| Адрес сайта | https://parkour.am |
| Последний `/trim` | 2026-12-04 |

## Этапы

| Этап | Название | Статус |
|---|---|---|
| 0 | Подготовка | закрыт |
| 1 | Каркас | закрыт |
| 2 | Контент | закрыт |
| 3 | Членство и платежи | в работе (3.13 после банка; 8.12) |
| 4 | Баллы | закрыт |
| 5 | Регистрации и кабинет | закрыт |
| 6 | Экзамены и сертификаты | закрыт |
| 7 | Видео и магазин | закрыт |
| 8 | Доводка и запуск | закрыт (8.12 с 3.13) |
| 9 | Обучающий портал | закрыт |
| 10 | Волонтёрство | закрыт |
| 11 | Школа (пакеты и посещения) | ждёт проверки владельцем (волны A+B) |

## В работе

- **11.12** SPEC — стоп: вопросы + Migration Gate (`todo.md`); RED после ответов и «go».
- 3.13: код готов, ждёт банк/VPOS (школу не блокирует).
- Хвосты: `socials`; exam — `owner-checks` § 6; A+B — «ок» в `owner-checks` § 11.

## Открытые вопросы (этап 11 и хвосты)

| Этап | Вопрос | Статус |
|---|---|---|
| 3 | VPOS.am: `amountMinor` AMD — драмы или ×100? | открыт; в коде × 100 |
| 11 | **11.12** freeze / weather N / extend / session_return | открыт — `questions.md` |
| 11 | Юртексты / налоги / выписка / phone | бэклог — `questions.md` |
| 6 | Заявка на экзамен из кабинета | на проде; ждёт owner-checks |

## Сделано (последние 5)

- 2026-12-04 | Deploy волны B | Fly Deploy ok, `release_command` migrate; smoke EN/HY/RU школа, admin cash→login, cabinet school→login, cash-confirm 200; Sentry prod 2h без ошибок | Actions `47282952102` / SHA `0f3bd47`
- 2026-12-04 | REVIEW волны B этапа 11 (11.10–11.11, `79bedc6..HEAD`) | без bugbot/security; crit-audit CLEAN; cash zone + e2e permissions PASS | `5a27b01` / `6d370cf` |
- 2026-12-03 | 11.11 стопер/лестница | `0023`, remind/escalate, cash/scan hold | `034ea66` / `3d269fd`
- 2026-12-03 | 11.10 наличные | `0022`, receive→confirm→deposit→settle | `59479ef`
- 2026-12-03 | Deploy волны A | Fly ok; smoke школа | Actions `47102355458`

## Известные проблемы и долги

- CSP (`csp.config.ts`): новый внешний хост — сначала туда; медиа — `https://media.parkour.am`.
- e2e: `global-setup` чистит `e2e-*@example.com`; полный Vitest локально под параллелью — таймауты Neon.
- `practice-queue` status=all без course: page 1 глобальной очереди на жирной Neon-dev может не видеть свежие фикстуры — тест скоупит по course.
- Роли Neon: прод `parkour_app`, dev `parkour_dev_app`. UptimeRobot 60 мин. `cron.yml` на часы.
- Пароль бэкапов — у владельца; в GitHub — `PROD_DATABASE_URL`, `BACKUP_PASSPHRASE`.
- Полный `npm run lint` / Vitest локально иногда зависают — зона + CI.
