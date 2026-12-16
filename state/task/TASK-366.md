---
id: TASK-366
kind: task
title: "Old leftover data repair 2: clean dangling legacy REQ-* refs in the board (owner approved)"
status: cancelled
revision: 6
createdAt: 2026-12-16T08:20:53.533Z
updatedAt: 2026-12-16T08:34:11.786Z
acceptance:
  - text: "extend `scripts/repair-taskboard-refs.mjs` so it also cleans legacy `REQ-*` ids that resolve to no current requirement (validate against every record under docs/analysis/*.json plus the state requirement mirrors — read where valid ids live before deciding; a valid REQ id must be kept; only dangling ones removed), same safety as the R-* repair: dry-run by default, `--apply`, timestamped backup of all four board files first, write through the taskboard service, timeline note on every changed row n"
    done: false
  - text: "quote dry-run output before apply: distinct dangling REQ ids, rows changed, refs removed, rows keeping valid ids; apply output; after apply: .dsh/taskboard.json parses, the dangling REQ ids are gone from taskboard rows, valid reqIds preserved; second dry-run reports 0 changes"
    done: false
  - text: "counts reported: how many rows had REQ-* refs total and how many removed; the previous 32 R-1..R-6 repair stays intact (0 broken R-* remain); `node scripts/check-file-size.mjs` exit 0 (keep the script within its file-size baseline, 147 lines, or split per the check's own rule), `node scripts/check-portability.mjs` quote; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; SHORT report ≤20 lines"
    done: false
boardId: task-mxpv1zyl-cr9t6m
chore: true
choreReason: "Owner approved cleaning the legacy REQ-* references too ('Старые требования можешь почистить тоже'): 142 old REQ-* ids, 276 refs in 133 rows have no current record; same data repair as R-1..R-6, through the taskboard service with backup."
nonScope: ["no plugin/product code changes", "no invented cancellation reasons", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
role: BACKEND
scope: [scripts/repair-taskboard-refs.mjs, "board data repair via the taskboard service (.dsh/taskboard.json)"]
---

Owner approved cleaning the historical requirement refs too: extend the board repair for legacy REQ-* ids that resolve to no current requirement (142 distinct ids, 276 refs in 133 rows). Dry-run first, backup all four board files, write through the taskboard service, remove only dangling ids, keep valid ones, timeline note per changed row, idempotent; quote before/after counts; keep the R-1..R-6 repair intact and checks green. Short report.
