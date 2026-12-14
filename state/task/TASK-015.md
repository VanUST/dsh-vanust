---
id: TASK-015
kind: task
title: "Fix the headless close's silent no-op and prove R-AUTH and R-WRITE"
status: done
revision: 7
createdAt: 2026-12-10T16:03:44.347Z
updatedAt: 2026-12-10T16:50:08.444Z
boardId: task-mxhqy7tb-7eof61
chore: true
choreReason: "The headless close path silently drops every measured run (written:0) because it builds the analysis service without the independence adapter; the rows close and the requirement stays unproven — a silent no-op on the owner's acceptance path."
nonScope: ["No change to the independence rule, the gates or the case library", "Do not reopen or re-close the three done rows", "No other script, plugin or document"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node scripts/accept-task.mjs --home /tmp/dsh-w1 --profile web --cwd /tmp/close-copy --id task-mxho9k2w-9ppp4o --run \"agent-submission-...:mxhqtd9a-k6nyr-1:AC-1,AC-2,AC-3\" -> {\"ok\":true,\"status\":\"done\",\"proven\":[\"harness-workflow/R-AUTH\"],\"written\":1}, exit 0; copy R-AUTH proven build {\"kind\":\"tree\",\"hash\":\"dd9146b8…\"}, rev 9->10", "live record read: rev 10, status ready; R-AUTH proven build dd9146b8766d…, R-WRITE proven build 706debe56632…, evidence 1 each, fingerprintMatches true, check errors 0", "git diff --stat scripts/accept-task.mjs -> 19 insertions, 4 deletions; plugins/analysis bytes unchanged (49fed942…)"]
resultSummary: "Headless-закрытие больше не теряет доказательство: accept-task передаёт сервису тот же адаптер независимости, что и смонтированный плагин (runVerdictOf из библиотеки кейсов). На копии закрытие дало written:1 и доказало R-AUTH; живая запись на rev 10 доказывает R-AUTH и R-WRITE."
role: BACKEND
scope: [scripts/accept-task.mjs, "the live record's agent-origin proofRuns write, which the class gate would count L2"]
---

Fix the silent no-op on the headless acceptance path and use it to prove the two W1 requirements. First, make scripts/accept-task.mjs give the analysis service the independence adapter the mounted plugin gives it, so a measured run is admitted instead of silently dropped. Then, through the copied deployment's service (agent origin), write the two proofRuns the closed W1 rows carry into the live record, and show the requirements read back as proven with their build hash.
