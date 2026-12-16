---
id: TASK-189
kind: task
title: "Trim docs/ARCHITECTURE.md under the section byte budget"
status: cancelled
revision: 6
createdAt: 2026-12-14T12:11:54.144Z
updatedAt: 2026-12-14T12:45:42.452Z
acceptance:
  - text: "`wc -c docs/ARCHITECTURE.md` is at or under 24576 bytes and `node --test plugins/state-feed/test/feed.test.mjs` exits 0"
    done: false
  - text: "the trim removes words, not facts: no contract, invariant, check or owner is lost; `node scripts/check-documentation.mjs` exits 0"
    done: false
  - text: "no other document is edited; quote commands with exit codes"
    done: false
boardId: task-mxn8fbuv-cmzz61
nonScope: ["no other document, no code, no restart, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-DRAW]
role: DOCS
scope: [docs/ARCHITECTURE.md]
---

Bring `docs/ARCHITECTURE.md` back under its 24576-byte section budget (currently 24578, two bytes over after the diagrams-removal edits) by tightening prose without losing any contract, invariant, check or owner. Then quote `wc -c docs/ARCHITECTURE.md`, `node --test plugins/state-feed/test/feed.test.mjs` and `node scripts/check-documentation.mjs` with exit codes.
