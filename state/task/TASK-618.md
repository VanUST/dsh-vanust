---
id: TASK-618
kind: task
title: "DEVOPS — поднять кандидат H08 на альтернативном порту"
status: done
revision: 7
createdAt: 2026-12-22T10:17:45.221Z
updatedAt: 2026-12-22T10:28:23.610Z
acceptance:
  - text: "Названы порт, URL/способ входа без секретов, PID, временный DSH_HOME, версии, команды/вывод/коды и что не проверено."
    done: false
boardId: task-mxyjvj72-n64vdp
chore: true
choreReason: "Временный инстанс для живой приёмки H08 на альтернативном порту по условию владельца; рабочий :3080 не останавливается."
nonScope: ["Не останавливать и не перезапускать :3080; не менять production profile/, state/, docs/ и исходники", "Не выводить секреты и токены в отчёт; временные файлы только в /tmp"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["ss -ltnp: 127.0.0.1:3081 pid=169089 (dsh web --port 3081), 127.0.0.1:3080 pid=6151 не менялся; curl :3080 -> HTTP 401 до и после", "temp boot manifest содержит @cc/dsh-project-state-panel rev d4c73d7dd1d0; client.js отдаётся HTTP 200 532614 байт", "docs-handoff.mjs sha256 da4216f5… совпадает с plugins/project-state/lib/docs-handoff.mjs; overviewDocuments ok true html_len 450454 CSP true sources 12 missing 0; clipboardDocuments ok true copied 12 totalBytes 533917 redactedLines 2", "dsh warning: project-state-panel не активирован: Error: command \"docs\" is already registered (src/docs-command-host.mjs:23); /docs остаётся у project-state"]
resultSummary: "Кандидат H08 поднят на альтернативном порту 3081 с временным DSH_HOME=/tmp/h08-candidate/home и профилем; :3080 (PID 6151) не останавливался и не менялся. В temp-профиле установлены H08-пакеты, docs-handoff.mjs совпадает с исходником и прямой вызов overview/clipboard успешен (overview 450454 байт, clipboard copied 12, totalBytes 533917, redactedLines 2); бандл панели отдаётся 200. Обнаружен дефект кандидата: project-state-panel не активируется из-за уже зарегистрированной команды /docs (два владельца команды), поэтому регистрация документов через панель недоступна; copy/Overview обслуживает project-state. Временный :3081 (PID 169089) оставлен для проверки; способ остановки — kill -TERM 169089, описание в /tmp/h08-candidate/README.txt."
role: DEVOPS
---

Поднять новый кандидат H08 на альтернативном порту (например 3081 или 3199) с отдельным одноразовым DSH_HOME и профилем в /tmp, используя исходники/подготовленные tarball'ы H08 (TASK-556; project-state с docs-handoff, project-state-panel, designmap, analysis, taskboard), не останавливая и не перезапуская :3080 и не меняя production-профиль/state/docs/плагины. Убедиться, что временный инстанс отдаёт новую версию службы документов (docs-handoff.mjs) и панель с копированием/Overview; дать URL с токеном (без печати секретов в отчёт), порт, PID, путь временного DSH_HOME, как остановить, и подтвердить, что :3080 PID и HTTP не менялись. Если для панели нужна сессия — обеспечить временный инстанс доступной рабочей областью/сессией так, чтобы проверяющий мог открыть State, не затрагивая production state. Оставить временный инстанс работать до проверки TESTER; вернуть команды/вывод/коды.
