---
id: TASK-771
kind: task
title: "Четвёртый коммит: запускатор и тест"
status: done
revision: 5
createdAt: 2026-12-04T19:42:44.136Z
updatedAt: 2026-12-04T19:45:13.817Z
acceptance:
  - text: "Четвёртый коммит содержит правку запускатора, тест B22 и записи; git status чист."
    done: false
  - text: "make verify exit 0; секретов и мусора в индексе нет."
    done: false
boardId: task-mx9e4s74-gw4pfj
chore: true
choreReason: "Правка умолчания дома в запускаторе и её тест остаются только в рабочем дереве после третьего коммита."
nonScope: ["Не менять содержимое файлов", "Не перезапускать сервер"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-343]
resultEvidence: ["Коммит fe98a93: 11 файлов, +253 / −21 — scripts/dsh-wrapper.sh (умолчание ~/.dsh), tests/b22/project-root.test.mjs, docs/analysis/init-location.json, журнал и строки состояния", "git status пуст; git log -4 показывает fe98a93, 543f5bb, bb78046, 8bac98d", "make verify 22/22 exit 0; секретов и мусора в индексе нет"]
resultSummary: "Четвёртый коммит фиксирует правку запускатора и её тест: дерево чистое, четыре коммита в истории, make verify 22/22."
role: BACKEND
---

Закоммитить правку запускатора и её тест.

1. `git status --short` — сведи список, проверь отсутствие секретов и мусора.
2. `git add -A`, `git commit` с сообщением: запускатор по умолчанию берёт живой дом ~/.dsh, тест красный до и зелёный после; установленный бинарь обновлён вне git.
3. `git status --short`, `git log -1 --oneline`, `make verify` — код.

Верни: хеш, число файлов, код make verify, что осталось.
