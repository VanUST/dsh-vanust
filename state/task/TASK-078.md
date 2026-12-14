---
id: TASK-078
kind: task
title: "W9-T1: finish the panel split after dropping the source-text slices"
status: done
revision: 10
createdAt: 2026-12-11T11:04:04.783Z
updatedAt: 2026-12-11T11:29:58.806Z
boardId: task-mxivopfj-6khik6
chore: true
choreReason: "PLAN.md W9-T1: the panel is one generated-looking file with no build step, so the plan screen and the dialogs cannot be added without editing a file nobody can review in pieces."
nonScope: ["No new screen or dialog", "No other panel behaviour change", "No profile, no docs"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node build-client.mjs → client.js 335.4 KiB, sha256 8d896206…; rebuilding from src/ is byte-identical to the evidence bundle", "surface comparison against HEAD: 82 __test keys before and after with the same key set, the same value types and primitive values, the same inject list and the same apply registrations, exit 0", "node --test plugins/project-state-panel/test/*.test.mjs → 66 pass, exit 0; test-all --only project-state-panel 15/15; project-state + taskboard suites 211 pass, exit 0", "freshness gate: one corrupted byte in a scratch copy → [FAIL] project-state-panel:bundle-fresh, exit 1; restored → [PASS], baseline moved from 23/24 to 24/25"]
resultSummary: "The panel is now built from 13 src modules by the same bundler as the design map into one committed client.js: the __test surface, inject list and apply registrations are identical to HEAD, the panel suites are green on the bundle, and the freshness gate catches a stale panel bundle."
role: BACKEND
scope: [plugins/project-state-panel/client.js]
sessions:
  - sessionId: 597b98fe-a084-44f4-a914-ebf4b1904839
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-11T10:22:48.174Z
---

Finish the panel split: remove the four assertions that slice the source text, keep every behavioural check, then move the panel to a built bundle whose __test surface is identical, and extend the freshness gate so a stale panel bundle is caught.
