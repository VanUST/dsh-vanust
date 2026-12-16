---
id: TASK-246
kind: task
title: "Record the proof-guard contract change (registry-derived allow-set) in docs/ARCHITECTURE.md"
status: cancelled
revision: 6
createdAt: 2026-12-14T15:24:48.867Z
updatedAt: 2026-12-14T15:51:49.590Z
acceptance:
  - text: "`docs/ARCHITECTURE.md` records the deliberate contract change: the proof-guard no longer exports `DOCS_SURFACE`/`DOCS_DATA_ROOTS` (the hardcoded path list beside the registry was the defect); the document allow-set comes from the document registry (`docs/INDEX.md` via `registeredDocuments`), a registered document is writable only by its owner preset — the reviewer finding is answered, not left open"
    done: false
  - text: "the sentence is placed where the write guard is described (the §2 row for the write guard / §4 invariants); no invariant is dropped and no other contract is weakened; file stays ≤24576 bytes (`wc -c`), `node scripts/check-documentation.mjs` exits 0 and `node --test plugins/state-feed/test/feed.test.mjs` 26/26; quote commands with exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxnfbfwt-z7owaq
nonScope: ["no code, no other document", "no restoration of the DOCS_SURFACE/DOCS_DATA_ROOTS exports", "no restart, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-PROSE]
role: DOCS
scope: [docs/ARCHITECTURE.md]
---

Record the deliberately changed write-guard contract in `docs/ARCHITECTURE.md`: the proof-guard no longer exports `DOCS_SURFACE`/`DOCS_DATA_ROOTS`; the set of documents the docs preset may write is derived from the document registry (`docs/INDEX.md` via `registeredDocuments`), and a registered document is writable only by its owner preset. Place it where the write guard is described, keep the file ≤24576 bytes by compressing prose (drop no invariant), and quote `wc -c`, `node scripts/check-documentation.mjs`, `node --test plugins/state-feed/test/feed.test.mjs`. Short report.
