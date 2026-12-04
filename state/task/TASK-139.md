---
id: TASK-139
kind: task
title: "Снять устаревшую запись proof-guard для state-feed"
status: done
revision: 5
createdAt: 2026-12-04T18:19:05.768Z
updatedAt: 2026-12-04T18:20:30.708Z
acceptance:
  - text: "Запись proof-guard для plugins/state-feed/index.mjs снята, потому что файл равен HEAD; до и после показано содержимое записи."
    done: false
  - text: "Гейт закрытия на этой строке больше не требует подписи за state-feed: проверено вызовом task_close на копии/пробной строке или тестом гейта."
    done: false
  - text: "make test ONLY=taskboard и make verify зелёные; другие записи proof-guard не тронуты."
    done: false
boardId: task-mx9b58mm-k6ru0w
nonScope: ["Не менять продуктовый код и кейсы", "Не закрывать TASK-085 — это сделает корень", "Не перезапускать сервер"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [EX-4]
resultEvidence: ["Запись proof-guard для plugins/state-feed/index.mjs удалена: было 8, стало 7, остальные не тронуты", "Доказательство: sha256 файла = sha256 HEAD = 75e0c190…; git status и git diff пусты", "Пробное закрытие в своём чате без подписи — ok:true; негативный контроль (файл реально изменён) — product_shell_violation; make test ONLY=taskboard 22/22, make verify 22/22"]
resultSummary: "Устаревшая запись proof-guard для plugins/state-feed/index.mjs снята: файл байт-в-байт равен HEAD, запись хранила тот же хеш. Гейт не ослаблен — пробное закрытие без подписи проходит, а негативный контроль с реально изменённым файлом по-прежнему отклоняется."
role: BACKEND
scope: [.dsh/proof-guard-violations.json, plugins/taskboard/test/]
---

Снять устаревшую запись нарушения, из-за которой закрытие TASK-085 требует подписи владельца области.

1. Покажи запись про `plugins/state-feed/index.mjs` в `.dsh/proof-guard-violations.json` (хеш, время, что ещё в ней) и докажи, что файл совпадает с `HEAD` (sha256, `git status`, `git diff`).
2. Если содержание совпадает с записью — удалить ровно эту запись (или пометить снятой, если формат требует), не трогая другие.
3. Проверь, что гейт закрытия больше не считает это нарушением: прогон теста гейта или пробный `task_close` на одноразовой строке в своём чате.
4. `make test ONLY=taskboard` и `make verify` — коды.

Верни: содержимое записи до/после, доказательство равенства файла HEAD, вывод проверки гейта, коды тестов, что не проверено.
