---
id: TASK-113
kind: task
title: "Panel: the plan screen from the projection's items"
status: done
revision: 6
createdAt: 2026-12-11T14:39:33.477Z
updatedAt: 2026-12-14T07:57:49.568Z
boardId: task-mxj3dv0u-m3tdsq
chore: true
choreReason: "The plan projection now carries items with criteria coverage and executing tasks, but the panel still renders the old requirement list, so the screen the owner drew has nothing behind it."
nonScope: ["No change to the projection or the record", "No schema version bump, no other screen"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["panel suite 66/66 exit 0; client.js rebuilt by the plugin's script (355.1 KiB, sha256 10d1f64b…)", "observation on the real plan projection: one item carrying 16 requirements, the counter reading Requirements: 16, a Drafts · 16 section, and a requirement's three criteria each naming its covering case and accepted run, with its four traced tasks and their statuses", "the draft chip appears on all sixteen rows; the confirm control appears in an owner session and is absent when the action is not wired", "empty states named: no requirement in the initiative, requirements counted with no row, and the not-measured state with its reason"]
resultSummary: "The plan screen draws the projection: sixteen requirements as one item with the plan counters, a drafts section, each criterion naming its covering case and accepted run, the executing tasks and their statuses, and the owner's confirm control on a draft."
role: BACKEND
scope: [plugins/project-state-panel/src/plan.mjs]
---

Give the owner the plan screen the prototype draws: items from the projection, each requirement with its criteria and their measured coverage, the tasks executing it and the plan counters, with a draft marked and confirmable.
