---
id: TASK-065
kind: task
title: "W10-T2+T3: a check for the purpose block, applied where we worked"
status: done
revision: 6
createdAt: 2026-12-11T09:56:22.322Z
updatedAt: 2026-12-11T10:02:24.901Z
boardId: task-mxit9pct-whvshw
chore: true
choreReason: "PLAN.md W10-T2 and W10-T3: the purpose line only appears where a block exists, and no file has one yet, so the standard needs a check and one module written to it."
nonScope: ["No mass edit of the whole repository", "No profile, no docs, no test deletion"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node scripts/check-inline-docs.mjs --only <the seven touched modules> → clean, exit 0 (before: 6 findings, exit 1)", "node scripts/check-inline-docs.mjs --sample 2 → 74 findings across the whole tree, exit 1; the untouched modules are reported, not edited", "outline through the product path shows purpose for validateStrict, apply (analysis, taskboard, proof-guard), computeChangeClass", "node --check on every edited file → exit 0"]
resultSummary: "The purpose standard is checkable: a new read-only check counts modules without the four-field block and exports without a docstring per area with a bounded sample, and the seven modules this programme touched carry the block, with the outline showing their purpose."
role: BACKEND
scope: [scripts/check-inline-docs.mjs]
---

Make the purpose standard real: a check that reports exported symbols without the four-field block or a mechanical docstring (counts plus a sample), and the block written on the modules this programme touched, with the check green on them and the outline showing their purpose.
