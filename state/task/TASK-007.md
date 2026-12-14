---
id: TASK-007
kind: task
title: "W1-T6 documentation: authority contract and registry cleanup"
status: done
revision: 9
createdAt: 2026-12-10T15:04:52.713Z
updatedAt: 2026-12-10T16:50:08.349Z
boardId: task-mxhoum9l-1slmu1
chore: true
choreReason: "A documentation row documents the wave; it implements no requirement of its own, so it carries a proof (the documentation gate) rather than a case run."
nonScope: ["No product code, no tests, no registry row for PLAN.md", "Do not touch docs/GUIDE.md, docs/TERMINOLOGY.md or any other registered document", "Do not re-add the deleted documents"]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["node scripts/check-documentation.mjs → documentation ok, EXIT 0", "node scripts/check-glossary.mjs → glossary ok, EXIT 0", "node --test plugins/analysis/test/authority-schema.test.mjs plugins/analysis/test/patch-merge.test.mjs plugins/analysis/test/manual-control.test.mjs → tests 26, pass 26, fail 0", "grep -c 'HARNESS-REVIEW\\|ARCHITECT-HANDOVER' docs/INDEX.md → 0", "docs/ARCHITECTURE.md §2: CT-AUTHORITY rewritten to the owner kind, CT-REQUIREMENT carries the agent mask and the S4 rule; code links corrected"]
resultSummary: "docs/ARCHITECTURE.md now states what W1 built: CT-AUTHORITY is the owner kind (quote + recomputed hash, minted only by a human-origin write, agent submission is a proposal plus draft, no path/section/version inside), and CT-REQUIREMENT carries the agent field mask, the human-origin intake rule and the S4 re-ready rule, each naming its check. The three deleted documents left docs/INDEX.md; check-documentation and check-glossary both exit 0."
role: DOCS
scope: [docs/ARCHITECTURE.md, docs/INDEX.md]
steps: ["Read the implemented authority and mask behaviour and the current CT-AUTHORITY / CT-REQUIREMENT passages", "Rewrite the authority paragraph: owner kind, quote hash, human-origin mint, proposal otherwise", "Add the agent field mask as a contract statement with its check", "Delete the three registry rows for deleted documents", "Run check-documentation and check-glossary; quote their exit codes"]
stepsDone: 5
---

W1-T6: document what wave W1 actually built. Rewrite the CT-AUTHORITY paragraph in docs/ARCHITECTURE.md to the owner kind (a stored quote with its recomputed hash, minted only by a human-origin submission; an agent submission is a proposal plus draft; no path, span or document identity), add the agent field mask to CT-REQUIREMENT (what an agent may write, the refusal, and the S4 re-ready rule), name the check for each, and remove the three registry rows whose documents are deleted.
