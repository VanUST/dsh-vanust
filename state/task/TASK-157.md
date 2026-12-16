---
id: TASK-157
kind: task
title: "Analysis S1: verify store.mjs against the 0.1.62 tarball, then move the pure helpers"
status: done
revision: 6
createdAt: 2026-12-14T10:36:33.726Z
updatedAt: 2026-12-14T10:51:40.807Z
acceptance:
  - text: "first: byte-for-byte comparison of `plugins/analysis/store.mjs` against the copy inside `plugins/cc-dsh-analysis-0.1.62.tgz` is quoted (identical, or the exact difference and how it was resolved)"
    done: false
  - text: "the pure top-level helper block of store.mjs (mask/fingerprints, basis and shape, normalisation/readiness, impacts/links) moves into modules ≤500 lines verbatim; before/after counts quoted"
    done: false
  - text: "the analysis suite passes (command + exit code) and packaging is 25/25 after repacking — no service closure moved in this slot"
    done: false
  - text: "one mask for schema and write, and the requirement basis/shape checks behave unchanged"
    done: false
boardId: task-mxn50qxo-dij37d
nonScope: ["analysis.mjs, test-cases, orchestrator, panel — other slots", "no behaviour change, no feature"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV]
role: BACKEND
scope: [plugins/analysis/store.mjs, plugins/analysis/lib/, plugins/analysis/package.json, plugins/cc-dsh-analysis-0.1.62.tgz]
---

Analysis slot S1. Step 1 (blocking, B-32): compare `plugins/analysis/store.mjs` byte-for-byte with the copy in `plugins/cc-dsh-analysis-0.1.62.tgz`; quote the result, and if they differ restore the tarball copy and say what differed. Step 2: move the top-level PURE helper block of `store.mjs` (4 482 lines) into named modules of at most 500 lines each — the write mask and fingerprints (≈213–448), the requirement basis and shape check (≈609–838), normalisation and readiness (≈1149–1603), impacts and links (≈2415–2812) — verbatim, changing only imports and exports. Do not touch the service closure, the merge/write paths or the evidence admission in this slot. Then run the analysis suite, add modules to `files` if needed, repack and prove `check-portability` exits 0. Short report.
