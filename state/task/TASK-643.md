---
id: TASK-643
kind: task
title: "DOCS-DATE Дата проверки в GUIDE"
status: done
revision: 5
createdAt: 2026-12-03T18:43:02.809Z
updatedAt: 2026-12-03T18:44:05.739Z
boardId: task-mx7wk8qz-p9xuse
chore: true
choreReason: "check-documentation падает на document_stale docs/GUIDE.md: дата проверки 2026-12-02 старше файлов, на которые GUIDE ссылается."
nonScope: ["Содержание не переписывать", "Код не менять"]
owner:
  kind: agent
  label: DOCS
  sessionId: 2ffdb1be-9578-450e-88ef-57dc33ed49a7
preset: docs
resultEvidence: ["docs/GUIDE.md:8 — «Дата проверки: 2026-12-03»; docs/TERMINOLOGY.md:7 — тоже", "node scripts/check-documentation.mjs → documentation ok, exit 0 (было 8 FAIL document_stale)", "git diff --stat → 2 files changed, 2 insertions(+), 2 deletions(-)"]
resultSummary: "Даты проверки GUIDE и TERMINOLOGY приведены в согласие с правилом document_stale: обе 2026-12-03, проверка документации зелёная (16 PASS, 0 FAIL). Содержание и ссылки не тронуты."
role: DOCS
scope: [docs/GUIDE.md, docs/TERMINOLOGY.md]
sessions:
  - sessionId: 2ffdb1be-9578-450e-88ef-57dc33ed49a7
    label: DOCS
    role: DOCS
    status: sleeping
---

Обновить дату проверки в docs/GUIDE.md, чтобы `check-documentation` перестал падать на `document_stale`.

1. Поставить `Дата проверки: 2026-12-03` в docs/GUIDE.md (коммит d83fa9b от 2026-12-03 тронул файлы, на которые GUIDE ссылается).
2. Проверить, не устарел ли по тому же правилу docs/TERMINOLOGY.md, и если да — обновить и там.
3. Ничего больше не менять: содержание, ссылки и структуру — как есть.

Ответ: что изменено, какие файлы. Верни сводку в задачу.
