---
id: TASK-086
kind: task
title: "W5 batch: the host adapter and its migrations"
status: done
revision: 6
createdAt: 2026-12-11T12:04:57.729Z
updatedAt: 2026-12-11T12:38:34.904Z
boardId: task-mxixv2bk-dbntd8
chore: true
choreReason: "PLAN W5-T1..T3, batched: nine plugins carry nine variant copies of three decisions (which preset an agent runs, which tools a surface allows, what working directory it gets); one callable module is the fix."
nonScope: ["No designmap migration, no profile edit, no docs", "No behaviour change in any migrated plugin"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["plugins/host-kit with the frozen four-function API, its README table of the nine old variants, and an inventory row mounted:false; twelve plugins migrated onto it", "duplication measurement in the batch's scope: presetOf, surfaceAllows and workingDir each have exactly one implementation, all in plugins/host-kit", "every migrated plugin suite green except the two pre-existing reds (orchestrator 109/112, test-cases 98/99), reproduced in a copy of the tree without the migration; check-role-table and the policy-docs test exit 0", "the import-form defect found here was fixed in the follow-up row: twelve manifests declare @cc/dsh-host-kit and a profile-shaped install imports all of them"]
resultSummary: "The host adapter exists and twelve plugins use it: one implementation each of presetOf, surfaceAllows and workingDir in plugins/host-kit, every migrated suite green apart from the two pre-existing reds, with the old variants tabulated in its README."
role: BACKEND
scope: [plugins/host-kit/index.mjs]
---

Do the host-adapter batch in one pass: create plugins/host-kit with the frozen four-function API as an unmounted library, migrate the seven plain-gate plugins and the six service consumers onto it, keep every behaviour and every suite green, and measure that each duplicated decision now has one variant.
