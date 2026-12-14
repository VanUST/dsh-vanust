---
id: TASK-011
kind: task
title: "W1-T4 verification: recompute the fifteen owner quote hashes"
status: done
revision: 7
createdAt: 2026-12-10T15:29:21.506Z
updatedAt: 2026-12-10T15:56:30.337Z
boardId: task-mxhpq3je-ccc24c
chore: true
choreReason: "W1-T4's acceptance requires reading the record back and recomputing each quote hash; the owner's run reports success, and a claim is not evidence."
nonScope: ["No product change; if the read refuses, report the exact code instead of editing the record", "No writes under docs/ or plugins/"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["reports/w1-basis-verify.json — {requirements:15, kindOwner:15, hashMatches:15, approved:15, alteredRefused:15, fileBytesUnchanged:true}, recordSha256 b7df296c…", "per-requirement lines: R-AUTH:owner:ok:refused … R-INLINE:owner:ok:refused", "record sha256 unchanged before/after; EXIT 0"]
resultSummary: "Independent verification of the mint: 15/15 requirements read as kind owner; authorityOf approves each by recomputing sha256 over the stored quote; a one-byte alteration in memory is refused with authority_quote_changed for all 15; the record file bytes were unchanged by the check."
role: BACKEND
scope: [reports/w1-basis-verify.json]
steps: ["Import the tree's plugins/analysis/store.mjs and create a service over the repository root", "Read the record; for each of the 15 requirements print id, source.kind, authorityOf verdict and the recomputed hash equality", "Alter one byte of a copied quote in memory only and show authorityOf refuses it; confirm the record file hash is unchanged", "Write reports/w1-basis-verify.json with {requirementId, kind, approved, hashMatches} rows"]
stepsDone: 0
---

Verify the owner's W1-T4 mint by reading the record through the tree's analysis service: every one of the 15 requirements must carry source.kind owner, authorityOf must approve each by recomputing sha256 over the stored quote bytes, and a one-byte alteration of a quote (in memory) must stop the approval while the record file stays byte-identical. Write the per-requirement rows to reports/w1-basis-verify.json and quote a summary.
