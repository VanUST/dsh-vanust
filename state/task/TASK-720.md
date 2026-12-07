---
id: TASK-720
kind: task
title: "B21 фаза 2: реестр, GUIDE и уборка однодневок"
status: done
revision: 5
createdAt: 2026-12-04T17:35:42.263Z
updatedAt: 2026-12-04T17:41:49.070Z
acceptance:
  - text: "PLAN.md зарегистрирован в docs/INDEX.md с типом, владельцем, сроком и датой проверки; реестр проходит строгую проверку."
    done: false
  - text: "Ловушки HANDOFF.md перенесены в docs/GUIDE.md, сам HANDOFF.md удалён; удалены все .md под reports/, неисполняемые файлы-доказательства (драйверы .mjs, PNG, JSON, логи) сохранены."
    done: false
  - text: "docs/GUIDE.md исправлен в двух местах и не содержит ложных утверждений о составе docs/; живой документ не ссылается на удалённый файл."
    done: false
  - text: "node scripts/check-documentation.mjs --registry-only и make verify — exit 0; отчёт с точными путями удалённого и сохранённого."
    done: false
boardId: task-mx99lg10-gv9njo
nonScope: ["Не удалять .mjs, PNG, JSON, текстовые логи и бэкапы конфигурации", "Не трогать state/, docs/analysis/, docs/cases/", "Не менять docs/ARCHITECTURE.md"]
owner:
  kind: agent
  label: DOCS
  sessionId: 6ba79726-bd36-4dcc-8672-024ce4d0e037
preset: docs
reqIds: [REQ-339]
resultEvidence: ["docs/INDEX.md — 8 строк: PLAN.md зарегистрирован как доменный документ (владелец — человек, ведёт orchestrator, срок 2027-03-04, проверка 2026-12-04)", "docs/GUIDE.md:10–15 и :120–141 исправлены; шесть ловушек из HANDOFF.md перенесены в §9, пункты 16–21", "Удалено 115 файлов: HANDOFF.md и 114 .md под reports/; сохранено 427 не-.md доказательств (123 .mjs, 82 PNG, 90 JSON, 24 лога)", "node scripts/check-documentation.mjs --registry-only → exit 0; node scripts/check-documentation.mjs → exit 0; make verify → exit 0; find reports -name '*.md' | wc -l → 0", "Зелёный прогон кейса D-1 mx99sr2t-f1shx-1: node docs/cases/drivers/t-live-docs.mjs — exit 0, 3/3, coveredCriterionIds REQ-018-C01…C04; красный mx99snc6-0470a-1 на копии HEAD — exit 1"]
resultSummary: "Уборка по подтверждению владельца сделана: PLAN.md зарегистрирован (8 строк реестра), GUIDE исправлен в двух местах и вобрал шесть ловушек HANDOFF.md, HANDOFF.md и все 114 .md под reports/ удалены, 427 файлов-доказательств сохранены. Строгий режим реестра, обычная проверка и make verify зелёные; .md в reports/ — ноль. Кейс D-1: красный mx99snc6 на копии HEAD (0/3), зелёный mx99sr2t (3/3, четыре критерия REQ-018)."
role: DOCS
scope: [docs/INDEX.md, docs/GUIDE.md, HANDOFF.md, reports/]
sessions:
  - sessionId: 6ba79726-bd36-4dcc-8672-024ce4d0e037
    label: DOCS
    role: DOCS
    status: sleeping
---

Фаза 2 B21 — уборка по подтверждению владельца.

1. Зарегистрировать `PLAN.md` в `docs/INDEX.md`: тип «доменный документ», владелец — владелец (человек), ведёт orchestrator, назначение «консолидированный план программы», срок — до §9 (предложить 2027-03-04), дата проверки — сегодня, ссылки.
2. `docs/GUIDE.md`: исправить `:12–14` («те три страницы — весь docs/») и §2.3 — добавить строку реестра в таблицу владельцев, убрать утверждение, что планы и handoff удаляются из дерева (PLAN.md — доменный документ). Перенести туда уникальные ловушки из `HANDOFF.md`, которых нет в GUIDE и ARCHITECTURE (сверить).
3. Удалить `HANDOFF.md` после переноса. Удалить все `.md` под `reports/` — и авторские отчёты, и копии `node_modules`; `reports/` остаётся с не-.md доказательствами (драйверы `.mjs`, PNG, JSON, логи), их не трогать. Перед удалением: если живой документ `docs/*.md` ссылается на удаляемый путь — ссылку убрать или заменить; если ссылается `docs/ARCHITECTURE.md` — назвать строку, но не править; если ссылается запись анализа или кейс — назвать файл и путь.
4. Проверки: `node scripts/check-documentation.mjs --registry-only` (exit 0), `node scripts/check-documentation.mjs` (exit 0), `make verify` (exit 0); `find reports -name '*.md' | wc -l` → 0.
5. Вернуть: что зарегистрировано, что удалено (точные пути и число), что сохранено как доказательство, какие ссылки пришлось поправить и какие остались на записях, коды проверок.
