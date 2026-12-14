---
id: TASK-057
kind: task
title: "W2 batch: dead entry, declared dependency, pack lists, refusal prose"
status: done
revision: 6
createdAt: 2026-12-11T09:39:42.910Z
updatedAt: 2026-12-11T09:45:19.186Z
boardId: task-mxisoabo-1lhixd
chore: true
choreReason: "PLAN.md W2 hygiene rows: a dead designmap entry, an undeclared dependency, pack-list drift and refusals whose prose drifted from the owner's wording — four leftovers that each pass every check today."
nonScope: ["No test deletion (that is W3-T2 and needs the owner's list)", "No profile edit, no repack, no restart", "No change to what any refusal means"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node tests/w2/refusal-prose.mjs → 16 differing codes, exit 1 (the only red among the four steps)", "build-client.mjs:46 entryPoints: [join(HERE, 'index.js')] and plugins/designmap/test/index.test.mjs imports it — the entry is live, so W2-T1's premise is false", "node tests/w2/designmap-roster.mjs → 14 probes, failedProbes 0, exit 0; node scripts/check-role-table.mjs exit 0; node scripts/check-portability.mjs 23/23 exit 0"]
resultSummary: "Stopped without changing a file: the designmap entry the plan calls dead is the bundle's build entry (build-client.mjs, README, its test), and steps two to four needed files outside the row's scope. The refusal-prose step was carried out in its own row and is green."
role: BACKEND
scope: [plugins/designmap/index.js]
---

Close the four W2 hygiene rows in one pass: delete the dead designmap entry with its test and leave no reference, declare the orchestrator's delegation-brief dependency without changing behaviour when it is absent, align every plugin's files list with the disk, and make the refusal prose one exported map so the taskboard's sentences match the owner's wording. Report each step with its own evidence and exit codes.
