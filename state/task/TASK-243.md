---
id: TASK-243
kind: task
title: "Fix REVIEWER BLOCK: gate counts untracked sources, dead imports, docs.mjs wrapper"
status: cancelled
revision: 6
createdAt: 2026-12-14T15:07:04.387Z
updatedAt: 2026-12-14T15:36:49.723Z
acceptance:
  - text: "P1: `scripts/check-file-size.mjs` and `scripts/economy-report.mjs` measure tracked AND untracked-not-ignored sources under the gate roots (`git ls-files --cached --others --exclude-standard`); `--write-baseline` regenerates `scripts/file-size-baseline.json` including the ~171 untracked files; `node scripts/check-file-size.mjs` exits 0 and names the higher measured count; `node scripts/economy-report.mjs` runs exit 0 with the same list"
    done: false
  - text: "P2 dead imports: unused import names removed in the 29 files (page.mjs empty `import { }`, store.mjs:44-49, state-base.mjs:18-27, and the rest the reviewer's scan named); no behaviour or export change; rebuild the panel client if its sources changed"
    done: false
  - text: "P2 wrapper: `plugins/project-state-panel/src/docs.mjs` deleted after its 3 importers (entry.mjs:10, page/page-view.mjs:9, page.mjs:14) point at `docs-view.mjs`; client rebuilt; panel suite 66/66 (make test ONLY=project-state-panel 15/15), affected suite counts unchanged, check-portability exits 0 after repacking what changed, check-file-size exits 0; quote commands with exit codes; report SHORT: ≤15 lines"
    done: false
boardId: task-mxneonb8-hb9i2c
nonScope: ["no product behaviour change", "no restoration of the removed proof-guard constants", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV4]
role: BACKEND
scope: [scripts/check-file-size.mjs, scripts/economy-report.mjs, scripts/file-size-baseline.json, plugins/project-state-panel/src/, plugins/project-state-panel/package.json, plugins/analysis/, plugins/project-state/lib/, plugins/taskboard/, plugins/test-cases/, plugins/orchestrator/]
---

Fix the REVIEWER's BLOCK findings: (P1) make `scripts/check-file-size.mjs` and `scripts/economy-report.mjs` measure tracked plus untracked-not-ignored sources (`git ls-files --cached --others --exclude-standard`) so the 171 new source files are counted, regenerate `scripts/file-size-baseline.json` with the script's `--write-baseline`, and prove both exit 0 with the higher count; (P2) remove the dead import names the extraction left in the 29 files (including the empty `import { }` in page.mjs), keeping every behaviour and export; delete the pass-through wrapper `plugins/project-state-panel/src/docs.mjs` after repointing its 3 importers to `docs-view.mjs`; (P3) leave the duplicated `lineCount` with a one-line why comment or share one helper. Rebuild the panel client, run the panel suite (15/15 make-test files), repack changed plugins, prove check-portability and check-file-size exit 0. Short report.
