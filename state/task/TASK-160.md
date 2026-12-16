---
id: TASK-160
kind: task
title: "Extraction: analysis.mjs to 500 lines per file"
status: done
revision: 6
createdAt: 2026-12-14T10:44:44.985Z
updatedAt: 2026-12-14T10:51:32.780Z
acceptance:
  - text: "`plugins/analysis/analysis.mjs` and every new module are ≤500 lines, with before/after counts and module names quoted"
    done: false
  - text: "the analysis suite passes 74/74 with exit 0 and packaging is 25/25 after repacking"
    done: false
  - text: "tool schemas, the agent tool and the owner command stay in place and the entry point keeps the service wiring; moved bodies are the same code"
    done: false
  - text: "new modules are listed in the package `files`"
    done: false
boardId: task-mxn59uzj-580kh7
nonScope: ["test-cases, orchestrator, panel — other slots", "no behaviour change, no new feature"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV]
role: BACKEND
scope: [plugins/analysis/analysis.mjs, plugins/analysis/lib/, plugins/analysis/package.json]
---

Extraction slot: split `plugins/analysis/analysis.mjs` (1 284 lines) into modules of at most 500 lines each — schema build, tool families, role admission, owner command — keeping the entry point as the service wiring. Bodies move verbatim, the tool schemas and the agent tool and owner command stay in place, and the same service keeps checking write rights and revision. Then run the analysis suite (expect 74/74), add new modules to the package `files`, repack and prove `check-portability` exits 0. Short report.
