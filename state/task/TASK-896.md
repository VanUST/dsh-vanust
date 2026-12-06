---
id: TASK-896
kind: task
title: "Применить патч компакции на живой установке и запушить"
status: done
revision: 5
createdAt: 2026-12-06T20:53:50.150Z
updatedAt: 2026-12-06T20:56:48.312Z
boardId: task-mxcbjr7r-8jeaft
chore: true
choreReason: "Владелец требует порог 0.5 для flash во всех маршрутах: скрипт готов и проверен на копии, теперь его нужно применить на установленном харнессе и запушить работу."
nonScope: ["Перезапуск сервера", "Правка исходников кита, кроме перечисленных", "Домашний каталог и .tmp/"]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 58f3f7bb-cc8d-4885-ab01-1d01abd7fc4f
preset: devops
resultEvidence: ["--apply --in-place: patched, четыре applied true", "Резолвер: 0.5/524288 у всех четырёх", "Коммит 297da37, HEAD == origin/main"]
resultSummary: "Патч применён к установленному харнессу, проверен и запушен."
role: DEVOPS
sessions:
  - sessionId: 58f3f7bb-cc8d-4885-ab01-1d01abd7fc4f
    label: DEVOPS
    role: DEVOPS
    status: sleeping
---

Применить патч порога компакции на установленном харнессе и запушить работу.

Сделай:
1. `node scripts/harness-compaction-flash.mjs --apply --in-place --json` — покажи вывод и код возврата.
2. `node scripts/harness-compaction-flash.mjs --check --json` — должно быть patched для presets/standard, ptc, minimal, cordis.
3. Проверь по установленному пакету, что резолвер плагина даёт для deepseek-flash 0.5 / 524288 у всех четырёх (можно повторить способ из проверки на копии).
4. Покажи `git status --porcelain`: ожидаются новый скрипт, правки install.sh, install.ps1, scripts/kit-update.mjs и записи state/.
5. Закоммить одним коммитом («compaction: deepseek-flash threshold 0.5 for the harness presets») и запушь `git push origin main`, без --force.
6. Покажи хеш коммита и результат push.

Сервер не перезапускать; домашний каталог не трогать.
