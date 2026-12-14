---
id: TASK-077
kind: task
title: "W8-T3: the owner may correct a case, and it shows"
status: done
revision: 6
createdAt: 2026-12-11T10:57:02.279Z
updatedAt: 2026-12-11T11:04:12.279Z
boardId: task-mxivfplz-mhz6eh
chore: true
choreReason: "PLAN.md W8-T3: the author-immutability rule stops the owner from correcting a case it wrote wrongly, and there is no audit of an owner edit."
nonScope: ["No change to which fields an agent may write", "No new tool"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["probe on a temp tree: a foreign agent edit → AUTHOR_ONLY; the owner edit → ok, history {\"action\":\"owner-edit\",\"overridesAuthor\":\"tester\"}; an author's own agent edit → action edit with no override", "changing testPath, expected or automated returns the case to stale, drops lastVerified and (for testPath) redFirst", "make test ONLY=plugins/test-cases → 16/16 passed, exit 0; docs/cases untouched by the probe"]
resultSummary: "An owner correction is now visible as such: the history records action owner-edit with the author preset it overrode, while an agent stays bound by authorship, and changing the expected result, the automation flag or the test path still returns the case to stale with its run dropped."
role: BACKEND
scope: [plugins/test-cases/test-cases.mjs]
---

Let the owner correct any case while the agent stays bound by authorship: a human-origin edit passes the author check and is recorded as an owner edit, and changing the expected result, the automation flag or the test path still returns the case to stale with its run dropped. Prove both directions.
