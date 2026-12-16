---
id: TASK-149
kind: task
title: "Extraction C1 (mechanical): portability check and panel styles"
status: done
revision: 6
createdAt: 2026-12-14T10:12:37.923Z
updatedAt: 2026-12-14T10:22:00.107Z
acceptance:
  - text: "`scripts/check-portability.mjs` and `plugins/project-state-panel/src/styles.mjs` are each ≤500 lines, with before/after counts quoted"
    done: false
  - text: "`node scripts/check-portability.mjs` exits 0 with its result order and exit code unchanged"
    done: false
  - text: "the panel is rebuilt from source and its suite passes (command + exit code)"
    done: false
  - text: "the page still inserts one stylesheet and later rules do not start applying earlier"
    done: false
boardId: task-mxn4627e-9fjurm
nonScope: ["panel page.mjs, store.mjs, requirements.mjs — separate slots (they need the factory shape)", "no behaviour change"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-SPLIT]
role: BACKEND
scope: [scripts/check-portability.mjs, plugins/project-state-panel/src/styles.mjs]
---

Mechanical extraction slot C1: shrink `scripts/check-portability.mjs` (1 174 lines) and `plugins/project-state-panel/src/styles.mjs` (830) to at most 500 lines each. In the portability check, the three parts move in order — source and platform checks, package list and archive comparison, build freshness and shipping set — while the entry point keeps the order of results and the exit code, and an empty list or a missing package file is never a success. In the styles, move whole blocks preserving the original rule order; the page still inserts one stylesheet. Rebuild the panel from source, run the panel suite, then run `node scripts/check-portability.mjs` and quote its exit code. Short report.
