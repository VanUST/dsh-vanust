---
id: TASK-319
kind: task
title: "R-PLANEXEC: remove spec/specProposal and spec.confirm from the analysis record"
status: cancelled
revision: 5
createdAt: 2026-12-15T13:54:40.090Z
updatedAt: 2026-12-15T14:17:18.103Z
acceptance:
  - text: "`plugins/analysis/lib/analysis-spec*.mjs` (four modules), the `spec`/`specProposal` fields in schema, mask, normalisation and `analysis_schema`, and the `spec.confirm` command / `confirmSpec` service path are gone; no dead export remains"
    done: false
  - text: "an old record without these fields reads unchanged (same fingerprint); a write carrying `spec`/`specProposal` is refused as an unknown field and nothing is written; `spec.confirm` is refused as an unknown op; vanished-API checks removed; grep for remaining references (`specProposal`, `spec.confirm`, `analysis-spec`) reported with file:line"
    done: false
  - text: "tests: `node --test plugins/analysis/test/*.test.mjs` passes (count), `node scripts/check-file-size.mjs` exit 0, repack analysis and `node scripts/check-portability.mjs` 25/25 exit 0; never touch or restart the :3080 harness; quote commands and exit codes; report SHORT: ≤20 lines"
    done: false
boardId: task-mxorizo1-xdhjy8
nonScope: ["no edits outside plugins/analysis/lib/ and plugins/analysis/test/", "no requirement write-rule or mask changes for other fields", "no restart or stop of :3080, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 75ba62ba-7ede-406e-979d-3d20f371c09d
preset: backend
reqIds: [R-PLANEXEC]
role: BACKEND
scope: [plugins/analysis/lib/, plugins/analysis/test/]
sessions:
  - sessionId: 75ba62ba-7ede-406e-979d-3d20f371c09d
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T11:57:36.838Z
---

Remove the analysis-record `spec` (R-PLANEXEC, ARCH-PLANEXEC approved): delete the four `analysis-spec*.mjs` modules, `spec`/`specProposal` from schema, mask, normalisation and `analysis_schema`, and `spec.confirm`/`confirmSpec` from command and service; old records read unchanged, writes carrying those fields and the old command are refused; remove vanished-API checks; list any remaining references. Run analysis tests, check-file-size, repack analysis, quote commands and exit codes. Short report.
