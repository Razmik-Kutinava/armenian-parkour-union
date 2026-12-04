# Архив этапа 11 — Школа (пакеты и посещения)

Формат: `дата | задача | итог | коммит`. Перенесено из `PROGRESS.md` («Сделано» / «В работе»), полные записи — здесь.

- 2026-12-02 | 11.0 docs школа | `10-SCHOOL.md`, этап 11 в `09`, decisions/questions/zone-notes |
- 2026-12-03 | 11.1 схема | миграция `0020_school`, откат `0020_down.sql`, канон `02` § 13 | `3962de5`
- 2026-12-03 | 11.2 админка | places/products/groups/templates, seed, `school.manage` | `f7697ae`
- 2026-12-03 | 11.3 возраст/пробное | trial 30д, guardian ≤12, schoolReady | `71f4fdb`
- 2026-12-03 | 11.4 покупка | order + manual confirm → active, school_package | `c149bef`
- 2026-12-03 | 11.5 кабинет ученика | QR, слоты, «приду», ledger history | `2df8b3f`
- 2026-12-03 | 11.6 кабинет тренера | сканер, manual, check-in | `3097036`
- 2026-12-03 | 11.7 сгорание/письма | `0021_school_reminders`, cron/school, trial offer | `a852fab`
- 2026-12-03 | 11.8 главная | HomeSchool + тарифы сверху, fest hero снят | `2f7e4e2`
- 2026-12-03 | 11.9 права зоны | coach gate, без членства, ledger append-only; e2e home | `f1229df` / `e59e9fd`
- 2026-12-03 | REVIEW волны A (11.0–11.9, `d70edf9..HEAD`) | общее ревью без bugbot/security (просьба владельца); crit-audit CLEAN; субагенты не звали | `da365f7`
- 2026-12-03 | 11.10 наличные | `0022_school_cash`, receive→confirm→deposit→settle | `59479ef`
- 2026-12-03 | 11.11 стопер/лестница | `0023`, remind/escalate, cash/scan hold | `034ea66` (+ settle auth `3d269fd`)
- 2026-12-04 | REVIEW волны B (11.10–11.11, `79bedc6..HEAD`) | без bugbot/security (просьба владельца); crit-audit CLEAN | (хеш REVIEW-коммита)
