---
id: TASK-067
kind: task
title: "E-W5b+E-W4c: resilient wait and an honest attach"
status: done
revision: 6
createdAt: 2026-12-11T10:02:20.713Z
updatedAt: 2026-12-11T10:05:34.761Z
boardId: task-mxithdqh-va6fxp
chore: true
choreReason: "OWNER-ADDENDUM E-W5 and E-W4: a wait that times out must detach without killing the child and be resumable by id, and the delegation gate must let a genuine chore through on L0 and treat an attach as a reference rather than a full call."
nonScope: ["No taskboard change, no case library change", "No profile, no docs"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["wait probe with fake clocks: the first wait returns state running, timedOut true, the child active and zero stop calls; the second wait by the same id returns the child's result with zero stop calls", "attach probe through the real delegate_task: ok, revision 2, patch keys status/role/preset/priority/owner/scope, title/objective/acceptance unchanged and the row keeps its own words", "chore on an L0 row with no reqIds → ok, task created", "session-reuse.test.mjs 5/5 exit 0; the orchestration suite keeps its three known reds (live record, two destructive-guard environment rows)"]
resultSummary: "A timed-out wait detaches without stopping the child and resumes by id; an attach adds a reference, returns the new revision and never rewrites the row's title, objective or acceptance; a chore with a reason passes on an L0 row without a requirement."
role: BACKEND
scope: [plugins/orchestrator/lib/child-wait.mjs]
---

Close the two flow items the addendum names: a wait that times out detaches, leaves the child alive and resumes by id; and the delegation gate lets a genuine chore through on L0 while an attach stays a reference that never rewrites the row's title, objective or acceptance.
