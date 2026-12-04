---
id: TASK-173
kind: task
title: "Четвёртый коммит: запускатор и тест"
status: active
revision: 2
createdAt: 2026-12-04T19:42:44.136Z
updatedAt: 2026-12-04T19:42:44.237Z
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
  sessionId: c4504691-04b2-4f02-a101-c4646636e20c
preset: backend
reqIds: [REQ-022]
role: BACKEND
sessions:
  - sessionId: c4504691-04b2-4f02-a101-c4646636e20c
    label: BACKEND
    role: BACKEND
    status: active
---

Закоммитить правку запускатора и её тест.

1. `git status --short` — сведи список, проверь отсутствие секретов и мусора.
2. `git add -A`, `git commit` с сообщением: запускатор по умолчанию берёт живой дом ~/.dsh, тест красный до и зелёный после; установленный бинарь обновлён вне git.
3. `git status --short`, `git log -1 --oneline`, `make verify` — код.

Верни: хеш, число файлов, код make verify, что осталось.
