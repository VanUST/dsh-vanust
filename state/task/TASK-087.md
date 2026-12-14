---
id: TASK-087
kind: task
title: "§7: the one-decision-one-module rule table"
status: cancelled
revision: 11
createdAt: 2026-12-11T12:05:18.504Z
updatedAt: 2026-12-11T12:38:37.084Z
boardId: task-mxixvfx9-ixgiuk
chore: true
choreReason: "CHANGE ORDER 1 §7: the convention 'one decision → one callable module' has no carrier; the architecture file is where a convention becomes checkable."
nonScope: ["No code change, no other document", "No contract dropped or weakened"]
owner:
  kind: agent
  label: ARCHITECT
  sessionId: 4e9e4ca5-3b34-4dbd-9e9a-a946e16fb7f6
preset: architect
role: ARCHITECT
scope: [docs/ARCHITECTURE.md]
sessions:
  - sessionId: 4e9e4ca5-3b34-4dbd-9e9a-a946e16fb7f6
    label: ARCHITECT
    role: ARCHITECT
    status: sleeping
    createdAt: 2026-12-11T12:05:14.926Z
---

Give the convention a carrier: a terse rule table in the architecture file where each duplicated decision names its one module, its callers and the check that keeps it single, starting with the host adapter's four functions.
