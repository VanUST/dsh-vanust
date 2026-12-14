---
id: TASK-039
kind: task
title: "Docs: the deployment procedure names one acceptance seat"
status: done
revision: 6
createdAt: 2026-12-11T08:58:49.185Z
updatedAt: 2026-12-11T12:33:17.455Z
boardId: task-mxir7ouc-erlxy6
chore: true
choreReason: "Two leftovers from the seat merge keep the documentation check red: rules/DEPLOYMENT.md still describes a critic seat, and a byte-identical duplicate of the registered addendum sits in the repository root."
nonScope: ["No product code, no profile edit, no plugin repack", "No change to the addendum's content or to PLAN.md", "No rewriting of the procedure beyond the seat rows and the sentences that name a critic"]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["node scripts/check-documentation.mjs → documentation ok, EXIT 0 (after: only the two AUDIT rows remain)", "node scripts/check-role-table.mjs → role table ok, EXIT 0; node scripts/check-glossary.mjs → glossary ok, EXIT 0", "rules/DEPLOYMENT.md now says eleven declarations, no preset-critic, and the acceptance seat paragraph describes tester measuring and attacking (L81-85, L149-163, L583-589)", "PLAN_EXTRA.md moved to /tmp/dsh-docs-staging/ with sha256 6309b56d… unchanged and bytes identical to OWNER-ADDENDUM.md; the repository root no longer holds it"]
resultSummary: "The deployment procedure now describes one acceptance seat (tester measures and attacks) with eleven presets and no critic, and the duplicate addendum left the repository root by a move that keeps its bytes; all three documentation checks exit 0."
role: DOCS
scope: [rules/DEPLOYMENT.md]
---

Finish the seat merge in the deployment procedure: rules/DEPLOYMENT.md describes one acceptance seat (tester) that measures and attacks, with no critic preset anywhere, and the unregistered duplicate of the addendum leaves the repository root by a move. Prove the documentation, role-table and glossary checks all exit 0.
