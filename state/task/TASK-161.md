---
id: TASK-161
kind: task
title: "Extraction: test-cases.mjs to 500 lines per file"
status: done
revision: 6
createdAt: 2026-12-14T10:48:47.114Z
updatedAt: 2026-12-14T10:51:32.620Z
acceptance:
  - text: "`plugins/test-cases/test-cases.mjs` and every new module are ≤500 lines, with before/after counts and module names quoted"
    done: false
  - text: "the test-cases suite passes with exit 0 and packaging is 25/25 after repacking"
    done: false
  - text: "acceptance stays with the library: tool names, schemas, refusal texts and the `DEFAULT_ROLE_TOOLS` table unchanged; moved bodies are the same code"
    done: false
  - text: "new modules are listed in the package `files`"
    done: false
boardId: task-mxn5gigd-lqbrig
nonScope: ["lib/acceptance.mjs, orchestrator, panel — other slots", "no behaviour change, no new feature"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV]
role: BACKEND
scope: [plugins/test-cases/test-cases.mjs, plugins/test-cases/lib/, plugins/test-cases/package.json]
---

Extraction slot: split `plugins/test-cases/test-cases.mjs` (2 111 lines) into modules of at most 500 lines each — run preparation, case authoring, run and suite, read/drift/lifecycle, tool wiring and the command. Bodies move verbatim; all exported names (ALL_TOOLS, INTAKE_TOOLS, DEFAULT_ROLE_TOOLS, gateForTask, createTools, sectionText, apply, readCase, writeCase, driftFor, …) stay importable from test-cases.mjs, and acceptance conditions stay with the library. Then run the test-cases suite, add new modules to the package `files`, repack and prove `check-portability` exits 0. Short report.
