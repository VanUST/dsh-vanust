---
id: TASK-719
kind: task
title: "B3 — TESTER: независимый кейс журнала и сохранения работы"
status: done
revision: 7
createdAt: 2026-12-23T14:30:03.426Z
updatedAt: 2026-12-23T14:45:42.887Z
acceptance:
  - text: "Названы red/green runId, вывод/коды, revision/status, вердикт R-BUG-4, case_gate и что не проверено."
    done: false
boardId: task-my08btbr-a0g68a
nonScope: ["Не менять продукт, profile, state, analysis и :3080; не выводить секреты", "Не записывать ложный вердикт; временные файлы только в /tmp"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqId: R-BUG-4
reqIds: [R-BUG-4]
resultEvidence: ["red my08dn5u-a6ygt-1; green my08dopi-y3zhh-1", "case_gate ok; proof R-BUG-4"]
resultSummary: "Кейс R-BUG-4 измерен; все сценарии B3 проходят; вердикт записан, R-BUG-4 доказан."
role: TESTER
scope: [docs/cases/]
---

Написать независимый кейс R-BUG-4 (B3) и измерить red/green: (1) каждая запись строки доски журналируется; отказ операции (например human+use_pause) после частичной записи не оставляет строку без записи журнала; последующее закрытие не даёт TASK_JOURNAL_MISMATCH; (2) reconcile сохраняет уже записанный результат ребёнка при переводе в blocked; (3) task_wait сохраняет последнее состояние/результат; при исчезновении результата в строке возвращает сохранённое, включая прерванный wait. Проверять реальные сервисы taskboard/orchestrator на временной доске; красный — на прошлой копии (0b06be32 или копия до B3) по поведению; зелёный — текущее дерево; не подгонять. Записать кейс в docs/cases/h29-b3/ через case_record, reqId R-BUG-4, covered AC-1,AC-2; linkedTaskId task-my086w53-dhd3fd; после green вердикт R-BUG-4 с taskId task-my086w53-dhd3fd, case_gate. Не менять продукт, profile, state, analysis, :3080; временные файлы только /tmp. Вернуть red/green runId, команды/вывод/коды, revision/status, вердикт, case_gate и что не проверено.
