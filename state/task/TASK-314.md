---
id: TASK-314
kind: task
title: "Verify + repack: preview shows only added/changed; draft record can be confirmed"
status: cancelled
revision: 5
createdAt: 2026-12-15T13:34:16.089Z
updatedAt: 2026-12-15T14:18:15.620Z
acceptance:
  - text: "`node --test plugins/analysis/test/*.test.mjs` passes (count quoted) and `node --test plugins/project-state-panel/test/*.test.mjs` passes"
    done: false
  - text: "`node plugins/project-state-panel/build-client.mjs` exit 0 and the client bundle rebuilt; `node scripts/pack-plugin.mjs --dir plugins/project-state-panel` and `--dir plugins/analysis` exit 0 with new versions quoted (panel 0.1.138 → next; analysis 0.1.83 → next)"
    done: false
  - text: "`node scripts/check-portability.mjs` 25/25 exit 0 and `node scripts/check-file-size.mjs` exit 0; report SHORT ≤12 lines with commands, output, exit codes"
    done: false
boardId: task-mxoqt5x1-1obst9
chore: true
choreReason: "Verify an inline UI/service fix (document preview: only added/changed; a draft record can be confirmed with no changes) and repack panel + analysis."
nonScope: ["no further edits", "no kit-update, no server start/stop, no restart of :3080", "no record edits, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: ["measurement: verify document preview fix, rebuild panel client, repack panel and analysis"]
---

Verify the inline fix for the document preview and repack panel + analysis: run the analysis and panel test suites, rebuild the panel client (`node plugins/project-state-panel/build-client.mjs`), repack panel and analysis, run check-portability and check-file-size. Quote commands, output, exit codes. Never touch the running :3080 harness. Short report.
