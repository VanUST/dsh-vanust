---
id: TASK-218
kind: task
title: "ADDITION 8 Z1+Z5: economy baseline script with paired metrics and stable JSON"
status: cancelled
revision: 5
createdAt: 2026-12-14T13:27:05.058Z
updatedAt: 2026-12-14T13:49:00.945Z
acceptance:
  - text: "a new script (`scripts/economy-report.mjs`) prints a stable JSON report (same input → same bytes, sorted keys): per-file line counts for the tracked sources, the longest files, orphan and cycle lists from the dependency tool if available (else a named reason in the JSON, never a silent empty), structural churn for a given base ref (default working tree vs HEAD) or null with reason, variant counts for the known duplicated seams (`presetOf`, `surfaceAllows`, `workingDir`), the `shortcut:` marker c"
    done: false
  - text: "the report names what it measured (base ref, commit/tree) so a zero is distinguishable from no data; paired metrics are printed together (lines, files, functions length, variants, shortcuts) — no single number as a verdict"
    done: false
  - text: "the script exits 0 on the current tree and is quoted with the first lines of its JSON; it does not install anything new; quote commands with exit codes; report SHORT: ≤12 lines"
    done: false
boardId: task-mxnb445d-q2qf5w
nonScope: ["no ratchet in make verify yet (Z2), no reviewer routing (Z4), no scope budget (Z3)", "no product change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 3476bd07-0caf-4c29-a4ba-70f9bcc26b1a
preset: backend
reqIds: [R-LEAN]
role: BACKEND
scope: [scripts/economy-report.mjs, scripts/lib/economy/]
sessions:
  - sessionId: 3476bd07-0caf-4c29-a4ba-70f9bcc26b1a
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T13:26:59.907Z
---

ADDITION 8 Z1 + Z5: write `scripts/economy-report.mjs` — the tree economy baseline with a stable JSON output: per-file line counts and the longest files for tracked kit sources, dependency orphans and cycles (from the tool already in the repo; if none, report null with the named reason), structural churn for a base ref (working tree vs HEAD by default) or null with reason, variant counts for the duplicated seams (`presetOf`, `surfaceAllows`, `workingDir`), the `shortcut:` marker count, and net LOC (added/deleted) for the measured range; print the paired metrics together and name the base ref and tree measured. Do not install anything; run it on the current tree and quote the JSON head and exit code. Short report.
