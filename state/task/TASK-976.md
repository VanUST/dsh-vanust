---
id: TASK-976
kind: task
title: "case_gate: исполнитель закрытой задачи из state/task"
status: done
revision: 6
createdAt: 2026-12-08T14:40:56.639Z
updatedAt: 2026-12-08T14:48:17.001Z
acceptance:
  - text: "case_gate для кейса R-6 называет исполнителя backend (из state/task/TASK-883), когда строки задачи нет в .dsh/taskboard.json; IMPLEMENTER_UNKNOWN больше не возникает для закрытой задачи с записью в state/task."
    done: false
  - text: "Неизвестный идентификатор задачи по-прежнему даёт IMPLEMENTER_UNKNOWN (fail closed)."
    done: false
  - text: "Тест на оба случая; панельные и test-cases тесты зелёные."
    done: false
boardId: task-mxet2ypf-q9stms
chore: true
choreReason: "case_gate не может назвать исполнителя закрытой задачи, строки которой нет в доске; это блокирует доказательство R-6."
nonScope: ["Не менять правило независимости и вердикты; не трогать доску, state/ вручную и :3080."]
owner:
  kind: agent
  label: BACKEND
  sessionId: 16c0ef0a-ecb6-4a71-9094-bbcb5d767233
preset: backend
resultEvidence: ["case_gate.execute({id:'r6-granitsa-klassa-moment-sozdaniya'}) → implementerPreset: backend, blockers: [], exit 0", "acceptanceOf с неизвестным taskId → implementerPreset null, IMPLEMENTER_UNKNOWN (fail closed)", "node --test plugins/test-cases/test/*.test.mjs → 85/85; plugins/project-state-panel/test/*.test.mjs → 67/67", "acceptance.mjs:100-139 journalTaskPreset (state/task/<id>.md или boardId); :252 acceptanceOf; :515 gateRows"]
resultSummary: "case_gate называет исполнителя закрытой задачи: сначала строка доски, затем state/task/<ID>.md (по имени или boardId); неизвестный id по-прежнему IMPLEMENTER_UNKNOWN. Для R-6 — backend, блокеров нет; тесты 85/85 и 67/67."
role: BACKEND
scope: [plugins/test-cases/lib/acceptance.mjs, plugins/test-cases/test/]
sessions:
  - sessionId: 16c0ef0a-ecb6-4a71-9094-bbcb5d767233
    label: BACKEND
    role: BACKEND
    status: sleeping
---

case_gate должен называть исполнителя закрытой задачи, когда её строки нет в .dsh/taskboard.json: сначала искать строку доски, затем state/task/<TASK-ID>.md (preset). Неизвестный идентификатор — по-прежнему IMPLEMENTER_UNKNOWN. Добавить тест на оба случая; после правки case_gate для кейса R-6 должен назвать backend.
