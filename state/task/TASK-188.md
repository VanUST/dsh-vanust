---
id: TASK-188
kind: task
title: "Repack proof-guard and host-kit after the guard and README edits"
status: cancelled
revision: 6
createdAt: 2026-12-14T12:11:46.229Z
updatedAt: 2026-12-14T12:23:11.762Z
acceptance:
  - text: "`node scripts/check-portability.mjs` exits 0 with 25/25 — the proof-guard and host-kit tarballs match their sources again"
    done: false
  - text: "`node --test plugins/proof-guard/test/*.test.mjs` passes and the repacked versions are quoted"
    done: false
  - text: "no source change beyond what is needed to make the tarball match; quote commands with exit codes"
    done: false
boardId: task-mxn8en66-q74x2w
nonScope: ["no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-DRAW]
role: BACKEND
scope: [plugins/proof-guard/, plugins/host-kit/]
---

Repack the two plugins whose tarballs no longer match their sources so `check-portability` is 25/25 again: `plugins/proof-guard` (proof-guard.mjs changed by the DOCS_OWNER guard fix) and `plugins/host-kit` (README.md changed by the diagrams text cleanup). Run `pack-plugin` for each, re-run `node scripts/check-portability.mjs` and quote the exit code. Short report.
