---
id: TASK-138
kind: task
title: "Finish Block C2-C4 and Block E1-E2 after TASK-136"
status: done
revision: 6
createdAt: 2026-12-14T09:42:33.369Z
updatedAt: 2026-12-14T10:00:07.249Z
acceptance:
  - text: "C2: `map_edit`, `map_render` and `diagram` no longer appear in the orchestrator's request header (they are not in its allow row), gated at registration through the host-kit surface rule like analysis/test-cases do; the header count is quoted, and if it is still one tool over `tools: 51` the tool is named with why it cannot be masked"
    done: false
  - text: "C3: `node scripts/schema-lint.mjs` exits 0 (`analysis_upsert` within budget) and the architect `schemaBytes` budget is met, or the measured reason it cannot be is quoted"
    done: false
  - text: "C4: `scripts/context-bounds-proof.mjs` measures the fresh request header instead of `allowNames.length <= 45`; its run is quoted"
    done: false
  - text: "E1: a manifest version bump (repack, restore) no longer demands an Analysis Record, with a test"
    done: false
  - text: "E2: the wrong-product check compares `surfaceHashOf` of the two trees rather than HEADs, with a test"
    done: false
  - text: "the analysis tarball is repacked after the panel-intake fix and `node scripts/check-portability.mjs` exits 0"
    done: false
boardId: task-mxn33ew6-rwvyea
nonScope: ["Block D persona budget, Y2–Y7 (ponytail) — later", "no restart, no install", "no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-HOST, R-LEAN, R-PACK]
role: BACKEND
scope: [plugins/designmap/, plugins/diagrams/, plugins/analysis/analysis.mjs, plugins/test-cases/lib/, scripts/context-bounds-proof.mjs, scripts/schema-lint.mjs, plugins/cc-dsh-analysis-0.1.60.tgz]
---

Finish the reviewer's Blocks C and E after TASK-136 stopped. C2: five tools reach the orchestrator header outside its allow row — `delegate_review` and `task_wait` (now granted in the profile; keep them), and `diagram` (plugins/diagrams), `map_edit`, `map_render` (plugins/designmap) which must NOT be reachable by the root: the owner alone draws the map. Make those two plugins gate their registration through the same host-kit surface rule analysis/test-cases already use, then quote the measured header count against `tools: 51` and name any remaining tool with why it cannot be masked. C3: shrink the `analysis_upsert` description and property prose until `scripts/schema-lint.mjs` exits 0 and the architect `schemaBytes` budget is met. C4: `scripts/context-bounds-proof.mjs` counts 45 rows — measure the fresh request header instead. E1: an ops class so a manifest version bump (repack, restore) does not demand an Analysis Record. E2: the wrong-product check compares `surfaceHashOf` of the two trees instead of HEADs, so an uncommitted fix still counts as a wrong product. Finally repack `plugins/analysis` after the panel-intake fix and prove `check-portability` exits 0.
