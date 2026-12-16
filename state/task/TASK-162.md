---
id: TASK-162
kind: task
title: "Extraction: acceptance.mjs to 500 lines"
status: done
revision: 6
createdAt: 2026-12-14T10:51:20.817Z
updatedAt: 2026-12-14T11:07:17.763Z
acceptance:
  - text: "`plugins/test-cases/lib/acceptance.mjs` and the new module are ≤500 lines, with before/after counts quoted"
    done: false
  - text: "the test-cases suite passes 99/99 with exit 0 and packaging is 25/25 after repacking"
    done: false
  - text: "the wording, its order and the decision stay in acceptance.mjs; an undeterminable executor still refuses acceptance and a missing expected case is never a success"
    done: false
  - text: "moved bodies are the same code — only imports, exports and paths changed"
    done: false
boardId: task-mxn5jr5y-ejazsg
nonScope: ["orchestrator, panel — other slots", "no behaviour change"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV]
role: BACKEND
scope: [plugins/test-cases/lib/acceptance.mjs, plugins/test-cases/lib/, plugins/test-cases/package.json]
---

Extraction slot: shrink `plugins/test-cases/lib/acceptance.mjs` (559 lines) to at most 500 by moving the journal executor lookup out into a named module, keeping the wording (`REASONS`), its order and the decision in acceptance.mjs. Behaviour must not change: an undeterminable executor refuses acceptance, a missing expected case is never a success. Then run the test-cases suite (expect 99/99), add the module to `files` if needed, repack and prove `check-portability` exits 0. Short report.
