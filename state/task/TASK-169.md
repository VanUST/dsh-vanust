---
id: TASK-169
kind: task
title: "Третий коммит: кейс R-1 и запись"
status: active
revision: 2
createdAt: 2026-12-04T19:37:36.892Z
updatedAt: 2026-12-04T19:37:36.967Z
acceptance:
  - text: "Третий коммит содержит кейс R-1, его драйвер, запись init-location и журнал; git status чист."
    done: false
  - text: "Секретов и мусора в индексе нет; make verify exit 0."
    done: false
boardId: task-mx9dy7fb-byxmya
chore: true
choreReason: "Кейс R-1, его драйвер и запись init-location появились после второго коммита; их надо зафиксировать, иначе ветка снова неполная."
nonScope: ["Не менять содержимое", "Не перезапускать сервер"]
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

Закоммитить кейс R-1 и его запись, чтобы ветка была полной.

1. `git status --short` — сведи список.
2. Проверь отсутствие секретов и мусора.
3. `git add -A`, `git commit` с сообщением: кейс запуска из любого каталога (красный до правки, зелёный на текущем), запись init-location завершена, живое наблюдение остаётся за владельцем.
4. `git status --short` и `make verify` — код.

Верни: хеш, число файлов, код make verify, что осталось.
