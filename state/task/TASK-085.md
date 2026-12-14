---
id: TASK-085
kind: task
title: "Fix the red analysis proof"
status: done
revision: 15
createdAt: 2026-12-11T11:42:47.037Z
updatedAt: 2026-12-11T12:05:02.146Z
boardId: task-mxix2jlj-unbzew
chore: true
choreReason: "CHANGE ORDER 1 §5 finding: the analysis proof is red in the tree (its fixture record carries no human layer, which the store now requires), so make test cannot be green and no claim can be measured by command."
nonScope: ["No product change, no store change, no docs", "No assertion removed: an expectation may change, quoting the rule that changed"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node scripts/analysis-before-decomposition-proof.mjs → 130/130 checks passed, exit 0, and the legacy section runs: 'a genuine 0.1.4 record is recognised as legacy, not as a hand edit' with legacy_fingerprint", "node --test plugins/analysis/test/*.test.mjs → 71 pass, exit 0", "no check deleted (128 → 130); the fixture now uses the owner door, a real run artifact, the change door for contracts, retirement by status, and TESTER where CRITIC was"]
resultSummary: "The analysis proof is green again at 130/130: its fixtures now write owner fields through the owner door, promote a requirement with a real run artifact and an independence verdict, move contracts through the change door, retire by status, and name TESTER where CRITIC used to be — with no assertion deleted."
role: BACKEND
scope: [scripts/analysis-before-decomposition-proof.mjs]
---

Make the analysis proof green again by giving its fixture record the human layer the store requires, without weakening an assertion, and show it reaching the legacy section it was written to check.
