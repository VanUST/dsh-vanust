---
id: TASK-360
kind: task
title: "Old leftover data repair: drop broken reqIds R-1..R-6 from .dsh/taskboard.json + report reasonless cancels"
status: cancelled
revision: 6
createdAt: 2026-12-15T15:57:52.847Z
updatedAt: 2026-12-16T08:20:54.311Z
acceptance:
  - text: "the repair is a named script under scripts/ (e.g. scripts/repair-taskboard-refs.mjs) with --dry-run and apply; it reads the taskboard ledger (.dsh/taskboard.json), finds every row whose reqIds names a requirement id that exists in no record under docs/analysis/*.json (the known broken ones are R-1..R-6), drops only those invalid ids while keeping valid ones, and records a timeline note on each changed row naming what was removed; idempotent (second run reports 0 changes); creates a timestamped b"
    done: false
  - text: "dry-run output quoted: row count changed, the distinct broken ids found, how many rows keep valid ids besides; apply output quoted; after apply: .dsh/taskboard.json parses (JSON.parse ok), the distinct broken ids no longer appear in taskboard rows, and if a taskboard maintenance/validation script exists run it and quote; do not touch requirement/case/analysis records"
    done: false
  - text: "cancellations without a reason (about 211 historical rows): count them, report the number and why they are not repaired (no reason can be reconstructed without inventing data) — do not write invented reasons; `node scripts/check-file-size.mjs` exit 0 (new script ≤500 lines; if the script is excluded from source scan follow the check's own rule); `node scripts/check-portability.mjs` quote; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; SHORT report ≤2"
    done: false
boardId: task-mxovxsbe-ii6qp2
chore: true
choreReason: "Old-programme leftover data repair (OPEN in PLAN.md): 32 references to non-existent requirement ids R-1..R-6 in old rows of .dsh/taskboard.json; the board ledger is data, not build output, so repair needs a dry-run script and a backup."
nonScope: ["no plugin or product code changes", "no invented cancellation reasons", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
role: BACKEND
scope: ["taskboard data repair script and .dsh/taskboard.json (dry-run then apply)"]
---

Repair the board data leftover: 32 rows in .dsh/taskboard.json reference requirement ids R-1..R-6 that exist in no analysis record. Write a dry-run/apply repair script (backup first, drop only invalid reqIds keeping valid ones, add a timeline note, idempotent, no invented data), apply it, verify the ledger parses and the invalid ids are gone, and count/report the reasonless cancellations without inventing reasons. Short report.
