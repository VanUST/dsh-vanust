---
id: TASK-008
kind: task
title: "W1-T4 re-base the W0 requirements to the owner basis"
status: done
revision: 3
createdAt: 2026-12-10T15:10:55.708Z
updatedAt: 2026-12-10T15:31:21.230Z
boardId: task-mxhp2edt-8052ki
chore: true
choreReason: "The basis re-base is process and tooling for the owner's act, not an implementation of R-AUTH or R-WRITE: those are implemented and measured by W1-T1 and W1-T2. The row carries its own verification report instead of a case run."
inline: true
resultEvidence: ["reports/w1-basis-verify.json — 15 rows, kindOwner 15, hashMatches 15, approved 15, alteredRefused 15, fileBytesUnchanged true, recordSha256 b7df296c8251b0bd3a47af9cb14bf1b8d6aed5a293b61a3f4a04b46c4ddf24d9", "node /tmp/w1-basis-verify.mjs (tree's plugins/analysis/store.mjs) → read ok true rev 9 status ready; EXIT 0", "docs/analysis/harness-workflow.json sha256 b7df296c… identical before and after the check; mtime 18:28:46 (the owner's run) of `node scripts/owner-basis.mjs reports/w1-basis.json`"]
resultSummary: "The owner ran `node scripts/owner-basis.mjs reports/w1-basis.json` and minted all 15 owner bases; the independent read-back through the tree's service confirms kind owner 15/15, every quote hash recomputed from the stored bytes matches, all 15 read as approved, an in-memory one-byte alteration of each quote is refused with authority_quote_changed, and the record file stayed byte-identical (rev 9)."
scope: [docs/analysis/harness-workflow.json]
steps: ["Draft the owner quote for each of the fifteen requirements from the owner's plan rows", "Owner confirms each requirement through the panel (the only human-origin mint)", "Read the record back and check that every requirement carries kind owner with a recomputed hash", "Re-run analysis_check and quote the result"]
stepsDone: 4
---

W1-T4: close the bootstrap. The fifteen W0 requirements were created by the agent with a proposal basis; move them to the owner basis (a verbatim owner quote plus its recomputed hash) through the panel, which is the only human-origin path after W1-T2. Nothing else in the programme can be proven until this row is done: a proposal without the owner's approval cannot admit a measured run. The orchestrator drafts the quote for each requirement and verifies the result; the owner acts in the panel.
