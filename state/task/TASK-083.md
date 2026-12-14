---
id: TASK-083
kind: task
title: "Change order §5: decide the six claims"
status: done
revision: 5
createdAt: 2026-12-11T11:37:25.011Z
updatedAt: 2026-12-11T11:42:36.857Z
boardId: task-mxiwvn30-9temh8
chore: true
choreReason: "CHANGE ORDER 1 §5: six claims must be confirmed or withdrawn by a command or a quoted file line before any work is built on them; nothing is implemented on a remembered fact."
nonScope: ["No code change, no docs change, no plan edit", "No delegation of the implementation of any claim"]
owner:
  kind: agent
  label: REVIEWER
  sessionId: 8ea1672b-1ec6-4d84-bfde-d0abae0fb5ce
preset: reviewer
resultEvidence: ["each claim decided with a command and exit code or file:line: 1 confirmed (baselineThreshold checks.mjs:123-130, runner test 1 pass), 2 confirmed as policy text and withdrawn as measurement (the only '42 sessions' occurrence is the policy sentence), 3 confirmed (store.mjs:1857-1862, HEAD 1601-1602), 4 confirmed for the case tools (exec.actor test-cases.mjs:408, panel :2118) and withdrawn as the universal discriminator (state uses origin human, analysis uses by human), 5 confirmed (store.mjs:4378", "gates run: runner baseline ratchet 1 pass, invariant 3 pass, authorRole 1 pass; the analysis proof is red with human_required before its legacy section"]
resultSummary: "The six claims are decided: four confirmed, two narrowed (the 42-session measurement is a remembered number, and exec.actor is the case library's discriminator rather than the system's), with the red analysis proof named as the reason no green run can carry claim 3."
role: REVIEWER
scope: [scripts/test-all.mjs]
sessions:
  - sessionId: 8ea1672b-1ec6-4d84-bfde-d0abae0fb5ce
    label: REVIEWER
    role: REVIEWER
    status: sleeping
    createdAt: 2026-12-11T09:23:08.669Z
---

Decide the six claims of the change order: for each, find the mechanism it names and report confirmed or withdrawn with the exact evidence, so the remaining waves rest on what the tree does and not on a remembered fact.
