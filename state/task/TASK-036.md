---
id: TASK-036
kind: task
title: "E-W3a: analysis_meta, analysis_debt and read selectors"
status: done
revision: 6
createdAt: 2026-12-11T08:57:02.193Z
updatedAt: 2026-12-11T09:03:10.132Z
boardId: task-mxir5ehe-swjq1s
chore: true
choreReason: "OWNER-ADDENDUM E-W3: the client cannot find one number — rev, debt, provable — without a heavy read; analysis_meta, analysis_debt and read selectors make the facts server-computed and cheap."
nonScope: ["No store.mjs edit (report design_problem if a shared count is missing)", "No specHash change (that is E-W2/W5-T2)", "No docs, no profile row (the mount is a following row)"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["fresh process on the live record (sha 448c290e… unchanged before and after, mtime equal): analysis_meta ok true, rev 23, status ready, debt 0, provable 0/16, 16 requirement ids with statuses, 824 bytes", "analysis_read full 40,683 bytes vs selector=meta 824, requirements 1,703, human 322 bytes", "analysis_debt ok true, count 0, threshold 10, items 0 — the same service.debt(cwd) the delegation refusal reads (store debt 0/10)", "node --test plugins/analysis/test/*.test.mjs → 71 pass, 0 fail, EXIT 0"]
resultSummary: "The small facts are now server-side: analysis_meta returns rev, status, debt, provable N/M and the requirement list in 824 bytes; analysis_debt returns the delegation refusal's own number from the same service.debt call; analysis_read selectors cut the 40,683-byte record to under 2 KB for meta, requirements and human."
role: BACKEND
scope: [plugins/analysis/analysis.mjs]
---

Give the client the small facts server-side: analysis_meta returns rev, status, debt, provable N/M and the requirement ids with statuses; analysis_debt returns the same number the delegation refusal would give; analysis_read accepts a selector so a 30 KB record reads as under 2 KB. Prove all three against the live record, read-only, and keep the plugin suite green.
