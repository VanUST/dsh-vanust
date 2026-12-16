---
id: TASK-140
kind: task
title: "Repack analysis and taskboard after the ops class"
status: cancelled
revision: 6
createdAt: 2026-12-14T09:52:35.953Z
updatedAt: 2026-12-14T10:07:34.684Z
acceptance:
  - text: "`node scripts/pack-plugin.mjs --dir plugins/analysis` and `--dir plugins/taskboard` run, quoting old and new versions, sha256 and the removed tarballs"
    done: false
  - text: "`node scripts/check-portability.mjs` exits 0"
    done: false
  - text: "`node --test plugins/analysis/test/*.test.mjs plugins/taskboard/test/*.test.mjs` still exits 0"
    done: false
  - text: "no source file is edited"
    done: false
boardId: task-mxn3gbry-qmlvg5
nonScope: ["no source edits", "no install, no restart", "no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-PACK]
role: BACKEND
scope: [plugins/cc-dsh-analysis-0.1.61.tgz, plugins/cc-dsh-taskboard-0.1.134.tgz, plugins/analysis/package.json, plugins/taskboard/package.json]
---

Repack the two plugins changed by Block E1 so the tree's packaging agrees with its source: `node scripts/pack-plugin.mjs --dir plugins/analysis` (0.1.61 → 0.1.62) and `--dir plugins/taskboard` (0.1.134 → 0.1.135). Then prove `node scripts/check-portability.mjs` exits 0 and `node --test plugins/analysis/test/*.test.mjs plugins/taskboard/test/*.test.mjs` still exits 0. Quote every command, the new tarball names, their sha256 and the removed old tarballs.
