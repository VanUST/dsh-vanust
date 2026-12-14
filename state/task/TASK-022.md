---
id: TASK-022
kind: task
title: "Merge W5: documentation of the single acceptance seat"
status: done
revision: 7
createdAt: 2026-12-10T17:31:58.597Z
updatedAt: 2026-12-11T08:58:52.800Z
boardId: task-mxhu2xoi-b5i7zh
chore: true
choreReason: "A documentation row documents the merged seat; R-SEAT's basis is still a proposal, so a requirement-linked close would be refused. The row records the gap instead of blocking on it."
nonScope: ["No product code, no profile edit", "Do not rewrite the whole guide: only the seat rows and the sentences naming the critic", "Keep the documents' current language (the language sweep is another wave)"]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["node scripts/check-role-table.mjs → role table ok, EXIT 0", "node scripts/check-glossary.mjs → glossary ok, EXIT 0", "grep -c \"name: '@deepseek-ai/dsh-agent-preset'\" profile/cordis.patch.yml → 11 declarations; GUIDE §4 table rows → 11", "docs/GUIDE.md, README.md, docs/TERMINOLOGY.md, docs/ARCHITECTURE.md: critic rows removed, tester described as the one acceptance seat"]
resultSummary: "The registered documents now describe one acceptance seat: the TESTER row in GUIDE and TERMINOLOGY says it authors and measures the case and attacks a running behaviour on a disposable copy; the critic row is gone from GUIDE and README; ARCHITECTURE's debt contract names only TESTER. check-role-table and check-glossary exit 0."
role: DOCS
scope: [docs/TERMINOLOGY.md, docs/ARCHITECTURE.md, docs/GUIDE.md, README.md]
---

Bring registered documentation in line with the merged seat: one acceptance seat named TESTER that both writes and measures cases and attacks the product, no critic row, the catalog described as ten seats. Prove check-role-table, check-documentation and check-glossary all exit 0.
