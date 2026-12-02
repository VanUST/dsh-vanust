---
id: TASK-626
kind: task
title: "Реализация: доска восстанавливает строку из журнала (ARCH-RESTORE-1)"
status: done
revision: 5
createdAt: 2026-12-02T10:47:36.734Z
updatedAt: 2026-12-02T11:02:41.585Z
boardId: task-mx604yv9-wgnirz
nonScope: ["docs/cases/** — кейс и драйвер принадлежат TESTER", "plugins/project-state/** — менять не нужно", "профиль, персоны, развёртывание"]
owner:
  kind: agent
  label: BACKEND
  sessionId: d5f33e9a-715a-4089-b80c-ec9f371864ac
preset: backend
reqIds: [REQ-326, REQ-327, REQ-328]
resultEvidence: ["драйвер: node docs/cases/drivers/taskboard-restore-acceptance.mjs → PASS, exit 0, 21 строка ok", "case_run green mx60mxip-otppi-1: exit 0, status verified, revision 5, runBy.taskId = task-mx604yv9-wgnirz", "case_gate по кейсу: ok true, reasons [], redSource wrong-product, testHashOk true", "красный сохранён: mx5wzsg7-b14fw-1 (git HEAD 4fef74a, restoredRows 0/3), контроль mx5zwfl6-fkur9-1", "живая копия workspace: первый task_list восстановил 5 строк TASK-596..600 (restored 7 open task row(s), доска 27 → 34)", "make verify exit 0 после перепаковки taskboard 0.1.102; tarball сверен с исходниками"]
resultSummary: "Восстановление строки доски из журнала реализовано по ARCH-RESTORE-1 и измерено: кейс TEST-143 verified зелёным прогоном mx60mxip-otppi-1 (драйвер PASS, exit 0), красный сохранён на копии git HEAD; живая копия workspace восстановила 5 строк TASK-596..600; make verify exit 0, tarball 0.1.102 сверен."
role: BACKEND
scope: [plugins/taskboard/taskboard.mjs, plugins/taskboard/test/, plugins/taskboard/package.json]
sessions:
  - sessionId: d5f33e9a-715a-4089-b80c-ec9f371864ac
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Реализовать восстановление строки доски из журнала по решению ARCH-RESTORE-1: загрузка доски (sweepOnLoad/onLoad) читает открытые TASK через ccProjectState и одним mutate под замком доски добавляет только отсутствующие строки (revision 1, timeline restored, одна запись лога на строку); команда /taskboard дожидается восстановления; task_remove сначала закрывает TASK в журнале; task_close/task_cancel принимают scope: "workspace". Доказать драйвером TESTER зелёным и make verify.
