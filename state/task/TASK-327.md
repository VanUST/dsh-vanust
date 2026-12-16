---
id: TASK-327
kind: task
title: "Verify + repack: papers registerForPresets fix + syntax scan of all modules"
status: cancelled
revision: 6
createdAt: 2026-12-15T14:23:12.214Z
updatedAt: 2026-12-15T14:51:29.738Z
acceptance:
  - text: "syntax scan: `node --check` on every `.mjs` under plugins/ and scripts/ reports no errors; list any file that fails with its error and do not change files"
    done: false
  - text: "`node --test plugins/papers/test/*.test.mjs` passes; `node scripts/pack-plugin.mjs --dir plugins/papers` exit 0 with the new version quoted (0.1.8 → next)"
    done: false
  - text: "`node scripts/check-inline-docs.mjs` exit 0, `node scripts/check-portability.mjs` 25/25 exit 0, `node scripts/check-file-size.mjs` exit 0, `make verify` exit 0; NEVER touch :3080/:3081/:3082; report SHORT ≤12 lines with commands, output, exit codes"
    done: false
boardId: task-mxosj15h-q63bdj
chore: true
choreReason: "Verify and repack the papers plugin after the inline comment fix (a stray '/**' from the W10 module block insertion commented out registerForPresets) and scan all modules for the same class of syntax corruption."
nonScope: ["no edits", "no restart or stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: ["measurement: verify papers fix + syntax scan + repack papers + make verify"]
---

Verify the papers plugin fix and repack it: run the papers tests, pack plugins/papers (new version), and scan every .mjs under plugins/ and scripts/ with `node --check` to find any other module broken by the W10 block insertion; then run make verify. Report. Read-only otherwise. Short report.
