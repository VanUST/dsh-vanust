---
id: TASK-997
kind: task
title: "Перемерить кейсы EX-4 после строки мутации"
status: review
revision: 5
createdAt: 2026-12-09T11:26:26.107Z
updatedAt: 2026-12-09T11:27:34.379Z
acceptance:
  - text: "Оба кейса EX-4 прогнаны на текущем дереве через case_run: успешные прогоны записаны, кейсы verified."
    done: false
  - text: "Продукт не менялся; отчёт: runId, exit, число проверок; при красном — вывод без переписывания проверки."
    done: false
boardId: task-mxg1lrmp-7kf2hp
chore: true
choreReason: "После возврата строки мутации в панель два кейса EX-4 надо перемерить на текущем дереве."
nonScope: ["Не менять продукт, кейсы и драйвер; только case_run."]
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: [docs/cases/]
---

Перемерить два кейса EX-4 на текущем дереве через case_run: успешные прогоны, кейсы verified.
