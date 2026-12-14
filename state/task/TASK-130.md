---
id: TASK-130
kind: task
title: "Add the trace row for R-WAIT so tasks can be traced to it"
status: done
revision: 6
createdAt: 2026-12-14T09:11:16.450Z
updatedAt: 2026-12-14T09:12:42.605Z
boardId: task-mxn1za5u-521yv3
chore: true
choreReason: "The new requirement R-WAIT has no trace row, so the analysis gate refuses any task traced to it (unresolved_trace); adding the trace row is record maintenance, not product behaviour."
owner:
  kind: agent
  label: ARCHITECT
  sessionId: 6be17bf1-3e40-45d3-b213-5d02453f5d2e
preset: architect
resultEvidence: ["analysis_upsert harness-workflow: trace row for R-WAIT added (T-CLOSE / C-ORCH / CT-CLOSE), second call resolved the impact and returned ok true, rev 65, status ready, check.errors 0, pendingImpacts []"]
resultSummary: "Добавлена строка трассировки R-WAIT (процесс T-CLOSE, компонент C-ORCH, контракт CT-CLOSE); запись `harness-workflow` в `ready` rev 65, 0 ошибок."
role: ARCHITECT
scope: [docs/analysis/harness-workflow.json, "add the trace row for R-WAIT"]
sessions:
  - sessionId: 6be17bf1-3e40-45d3-b213-5d02453f5d2e
    label: ARCHITECT
    role: ARCHITECT
    status: sleeping
    createdAt: 2026-12-14T08:58:58.771Z
---

Add a trace row for the new requirement `R-WAIT` in the Analysis Record `harness-workflow` so tasks can be traced to it (the gate refused with `unresolved_trace`). Read the record, find how the other requirements' trace rows are shaped (processId, componentId, contractIds, dataIds, status), add one row for R-WAIT in the shape the validator accepts (the orchestrator's tools are not a product component beyond the existing C-ORCH / CT-CLOSE; use the closest honest process and component rather than inventing a new one), send the whole trace array as `analysis_upsert` requires, then `analysis_check` must report ready with zero errors and no unresolved trace. Do not change any text, criterion or capability of R-WAIT. Report the rev and the check output.
