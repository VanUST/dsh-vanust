---
id: TASK-003
kind: task
title: "Коммит и пуш процедуры выдачи прав на пуш"
status: done
revision: 4
createdAt: 2026-12-02T14:12:29.847Z
updatedAt: 2026-12-02T14:14:09.317Z
boardId: task-mx67ggq5-upp8nx
chore: true
choreReason: "Процедура выдачи прав на пуш только что настроена впервые и стоила двух отказов; её надо зафиксировать в документе развёртывания, иначе следующий человек пройдёт те же грабли."
nonScope: ["код плагинов", "state/ и docs/analysis/", "перезапуск"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 65173473-0ecc-4107-87a9-a111c82ef718
preset: backend
resultEvidence: ["ca9768c: rules/DEPLOYMENT.md §3.1 (+33 строки) — токен, файл 600 вне дерева, профильный helper, проверка credential fill, ротация, оговорка про общий профиль", "git push → 3f126de..b462f00 main -> main, exit 0", "git ls-remote origin refs/heads/main = b462f00 = git rev-parse HEAD; rev-list --left-right --count = 0 0", "make verify 20/20, documentation ok, exit 0; git status --porcelain пуст", "b462f00 отдельным коммитом — строки ledger, которые дописал живой хост"]
resultSummary: "Процедура выдачи прав на пуш зафиксирована в rules/DEPLOYMENT.md §3.1 и на remote вместе со строками ledger: origin/main = b462f00, дерево чистое, make verify 20/20."
role: BACKEND
scope: [rules/]
sessions:
  - sessionId: 65173473-0ecc-4107-87a9-a111c82ef718
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Закоммитить и запушить документ с процедурой выдачи прав на пуш, доказав, что remote совпал с локальной вершиной и make verify зелёный.
