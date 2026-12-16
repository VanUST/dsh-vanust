---
id: TASK-172
kind: task
title: "Fix wave regressions: taskboard seam direction and the three policy-text readers (B-36, B-37)"
status: cancelled
revision: 6
createdAt: 2026-12-14T11:08:32.811Z
updatedAt: 2026-12-14T11:46:54.323Z
acceptance:
  - text: "B-36: `node scripts/check-boundaries.mjs --check` exits 0 with no new exception — the taskboard lib modules no longer import back from `taskboard.mjs` (shared helpers move into a lib module or arrive by field) and the taskboard suite still passes 129/129"
    done: false
  - text: "B-37: `check-documentation`, `check-glossary`, `check-prompt-playbooks` exit 0 — each reader follows the owner module `plugins/orchestrator/lib/orch-policy.mjs` (import its exported constant) instead of reading `orchestrator.mjs` text; no second copy of the text is created"
    done: false
  - text: "`node scripts/check-portability.mjs` exits 0 after repacking the touched plugins"
    done: false
  - text: "every claim is a command with its exit code; no test is weakened"
    done: false
boardId: task-mxn65x7i-qcwdlx
nonScope: ["no behaviour change in the product beyond the seam direction", "no second pass on remaining >500 files", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV2]
role: BACKEND
scope: [plugins/taskboard/lib/, plugins/taskboard/taskboard.mjs, plugins/taskboard/package.json, scripts/check-boundaries.mjs, scripts/check-documentation.mjs, scripts/check-glossary.mjs, scripts/check-prompt-playbooks.mjs]
---

Fix the two regressions the boundary gate found after the extraction wave. (B-36) `check-boundaries` refuses six findings: `plugins/taskboard/lib/{apply-state,disk,service-owner,service-restore,service-storage,shell}.mjs` reach the board writer through `plugins/taskboard/taskboard.mjs` because the lib factories import back from the entry point; make the seam one-directional — shared helpers move into a lib module or arrive as factory fields, never an import of the entry, no new exception in `check-boundaries`. (B-37) three gates read `plugins/orchestrator/orchestrator.mjs` text and lost the blocks moved to `lib/orch-policy.mjs`: `check-documentation` (development rules block), `check-glossary` (template terms), `check-prompt-playbooks` (`CHILD_POLICY`) — make each reader import the owner module's exported constant instead of reading text, with no second copy of the text. Then run check-boundaries, the three gates, the taskboard and orchestrator suites, repack what changed and prove `check-portability` exits 0. Short report.
