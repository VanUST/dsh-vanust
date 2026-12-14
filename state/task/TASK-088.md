---
id: TASK-088
kind: task
title: "The architect may write the architecture"
status: done
revision: 5
createdAt: 2026-12-11T12:24:06.745Z
updatedAt: 2026-12-11T12:25:48.734Z
boardId: task-mxiyjp4u-tgbhy3
chore: true
choreReason: "The documentation guard refuses the architect on docs/ARCHITECTURE.md, but the policy makes the architect that file's owner; the rule as written blocks its owner."
nonScope: ["No other document, no other preset", "No change to the docs allow-set"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 86208adf-ac40-4a42-916a-3e019725616b
preset: backend
resultEvidence: ["probe through the real apply() and the pre-execute listener on the live registry: architect allowed on docs/ARCHITECTURE.md; backend still refused there; architect refused on docs/GUIDE.md and docs/TERMINOLOGY.md, all with the unchanged DOCS_OWNER text", "reconstruction of the pre-edit guard on the same probe fails the architect write, so the difference is the change", "node --test plugins/proof-guard/test/*.test.mjs → 14 pass, exit 0"]
resultSummary: "The architecture file's owner can write it: the architect is allowed on docs/ARCHITECTURE.md alone, every other preset and every other registered document keep the docs-only rule with the unchanged refusal text."
role: BACKEND
scope: [plugins/proof-guard/proof-guard.mjs]
sessions:
  - sessionId: 86208adf-ac40-4a42-916a-3e019725616b
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-11T11:16:24.149Z
---

Let the architecture file's owner write it: the architect is allowed on docs/ARCHITECTURE.md, every other preset and every other registered document keeps the docs-only rule, and the refusal text is unchanged.
