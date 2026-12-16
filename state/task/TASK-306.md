---
id: TASK-306
kind: task
title: "Fix schema-lint RED: shorten analysis_upsert description"
status: cancelled
revision: 3
createdAt: 2026-12-15T13:02:15.731Z
updatedAt: 2026-12-15T13:03:34.190Z
acceptance:
  - text: "analysis_upsert description is well under the schema-lint red limit and keeps the owner_only_field, proofRuns, unknown-key and acceptHandEdit rules"
    done: false
  - text: "node scripts/schema-lint.mjs exit 0 and make verify exit 0 after repack"
    done: false
boardId: task-mxopo69i-tu0ht2
chore: true
choreReason: "Bug found by the boundary run: schema-lint RED on the analysis_upsert tool description; a local description fix unblocks make verify."
inline: true
nonScope: ["no other edits", "no restart :3080, no commit"]
scope: [plugins/analysis/lib/analysis-apply-tools.mjs]
---

make verify is red at schema-lint: analysis_upsert description is 1226 B (red zone). Shorten the tool description in plugins/analysis/lib/analysis-apply-tools.mjs (drop the stale spec paragraph and trim), then repack analysis and re-run make verify.
