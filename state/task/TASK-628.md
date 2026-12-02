---
id: TASK-628
kind: task
title: "Зелёный прогон TEST-143 и линковка с задачей восстановления"
status: done
revision: 6
createdAt: 2026-12-02T11:00:56.696Z
updatedAt: 2026-12-02T11:13:34.803Z
boardId: task-mx60m42l-b73yii
nonScope: ["plugins/taskboard/** — код уже сделан BACKEND", "другие кейсы (TEST-140..142)", "перезапуск и развёртывание"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-326, REQ-327, REQ-328]
resultEvidence: ["case_run green mx60mxip-otppi-1: exit 0, status verified, revision 5; runBy.taskId = task-mx604yv9-wgnirz", "case_gate по кейсу: ok true, reasons [], redSource wrong-product, testHashOk true", "драйвер на текущем дереве: PASS, exit 0, 21 строка ok", "analysis taskboard-restore-from-ledger rev 18: 3 proven, completion ok"]
resultSummary: "Зелёный снят и записан: TEST-143 verified (run mx60mxip-otppi-1, exit 0), кейс привязан к TASK-626, case_gate чист; инициатива восстановления доски закрыта тремя доказанными требованиями."
role: TESTER
scope: [docs/cases/]
---

Снять зелёный по кейсу TEST-143 после реализации восстановления доски: прогнать драйвер, записать прогон в кейс (status verified), связать кейс с задачей TASK-626 (linkedTaskId) и вернуть вывод с exit code. Если красный — вернуть дефект с шагом и выводом, не подписывая.
