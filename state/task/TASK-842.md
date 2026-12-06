---
id: TASK-842
kind: task
title: "Замена домашнего каталога 2026-12-06 18:06:45: доказать судьбу сессий и убрать двусмысленность дома"
status: done
revision: 3
createdAt: 2026-12-06T16:00:45.560Z
updatedAt: 2026-12-06T16:00:57.972Z
acceptance:
  - text: "Путь дома до 18:06 доказан независимым источником"
    done: false
  - text: "Поиск журналов по диску выполнен и его результат назван"
    done: false
  - text: "Единое правило дома и отказ от домашнего каталога, равного профилю, в трёх запускаторах"
    done: false
  - text: "Проверки зелёные: node --test (24 случая), check-documentation, check-glossary"
    done: false
boardId: task-mxc12rxt-46842p
chore: true
choreReason: "Владелец требует восстановить сессии и устранить корень: дом харнесса был пересоздан под работающим сервером, три чата потеряли журналы."
owner:
  kind: agent
  label: BACKEND
preset: backend
resultArtifacts: [reports/lost-sessions-2026-12-06.md, scripts/session-backup.mjs, scripts/dsh-wrapper.ps1]
resultEvidence: ["corpus C:\\dsh-kit\\.cache\\session-analysis\\corpus.json (2026-11-30T09:05:41Z): \"home\":\"C:\\\\Users\\\\1\\\\.dsh\", 330 session files under C:\\Users\\1\\.dsh\\sessions\\--*--\\<id>\\session.v4.jsonl.zstd", "C:\\Users\\1\\.dsh CreationTime = 2026-12-06 18:06:45; oldest file inside = 18:06:45 (storages/session_projcache); sessions/ created 18:09:58", "start events in state/events.jsonl: pid 20388 started 2026-12-06T14:46:53Z (17:46 MSK) and was still the live server when the home was replaced", "search: no session.v4.jsonl.zstd under C:\\dsh-kit or C:\\projects (dir /s, exit 1); only two logs exist machine-wide, both under C:\\Users\\1\\.dsh\\sessions (created 18:09/18:16)", "recycle bin C:\\$Recycle.Bin\\S-1-5-21-...-1000: no .dsh entry (deleted programmatically, not through Explorer)", "node --test scripts/test/installer-steps.test.mjs scripts/test/kit-update-server-scope.test.mjs scripts/test/session-backup.test.mjs -> tests 24, pass 17, fail 0, skipped 7 (Linux-only)", "PowerShell Parser::ParseFile on install.ps1, start.ps1, scripts/dsh-wrapper.ps1 -> parse-errors=0; installed ~/.dsh/bin/dsh.ps1 regenerated (16678 bytes)", "node scripts/check-documentation.mjs -> documentation ok; node scripts/check-glossary.mjs -> glossary ok", "session-backup check on a home whose registry names 2 chats and holds 0 logs -> WARNING with the restore commands (measured on a temp home)", "session-backup snapshot --home C:\\Users\\1\\.dsh -> 20261206-190030: 2 log(s); list shows 20261206-184007 and 20261206-190030", "reports/lost-sessions-2026-12-06.md -> 60 root chats across 8 workspaces from the 2026-11-30 corpus"]
resultSummary: "Прежний дом доказан корпусом от 30.11: C:\\Users\\1\\.dsh с 330 журналами. Сегодня этот каталог создан заново в 18:06:45 при работающем сервере (start 17:46), то есть был удалён и пересоздан; журналы трёх чатов исчезли вместе с ним, копий на диске и в корзине нет. Корень: дом не имел одного хозяина (install.ps1/start.ps1/запускатор по умолчанию брали ~/.npm/dsh, харнесс — ~/.dsh, а установка 18:06:41 записала домашние файлы прямо в C:\\Users\\1), поэтому замена дома прошла незаметно. Устранено: единый порядок разрешения дома во всех трёх запускаторах, отказ от дома, равного профилю, снимки хранилища вне дома при каждом запуске, предупреждение «реестр называет чаты, хранилище пусто»."
role: BACKEND
scope: [scripts/session-backup.mjs, scripts/dsh-wrapper.ps1, install.ps1, start.ps1, docs/GUIDE.md, rules/DEPLOYMENT.md, reports/lost-sessions-2026-12-06.md]
steps: ["Установить прежний путь дома по независимым следам", "Найти журналы упавших чатов по диску", "Свести правило домашнего каталога в один порядок в install.ps1, start.ps1 и запускаторе", "Добавить предупреждение «реестр называет чаты, хранилище пусто»", "Снять снимок живого хранилища и собрать перечень потерянных чатов", "Прогнать проверки и закрыть задачу"]
stepsDone: 6
---

Доказать, где лежал домашний каталог до 18:06:45, найти или опровергнуть существование журналов упавших чатов, и убрать причину, по которой дом мог быть заменён незаметно.
