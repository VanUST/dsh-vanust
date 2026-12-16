---
id: TASK-307
kind: task
title: "Verify: schema-lint after analysis_upsert description fix + repack analysis"
status: cancelled
revision: 6
createdAt: 2026-12-15T13:02:35.481Z
updatedAt: 2026-12-15T13:08:09.976Z
acceptance:
  - text: "`node scripts/pack-plugin.mjs --dir plugins/analysis` repacks the analysis plugin so its tarball matches the edited source (quote old → new version, exit code)"
    done: false
  - text: "`node scripts/schema-lint.mjs` exit 0 with the analysis_upsert line no longer RED (quote the line and the byte count); if still RED quote actual bytes"
    done: false
  - text: "`make verify` exit 0 (16/16) after the repack; report SHORT: ≤10 lines"
    done: false
boardId: task-mxopoezc-2jtmm0
nonScope: ["no source edits", "no restart, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-INTAKE]
role: TESTER
scope: ["measurement: repack analysis + schema-lint + make verify"]
---

After the inline description fix for schema-lint RED, repack the analysis plugin and verify: run `node scripts/pack-plugin.mjs --dir plugins/analysis`, then `node scripts/schema-lint.mjs` and `make verify`; quote exit codes and the analysis_upsert schema-lint line. Read-only otherwise. Short report.
