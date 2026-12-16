---
id: TASK-337
kind: task
title: "R-DOCTRUTH follow-up: GUIDE state-feed line + check-documentation unknown package"
status: cancelled
revision: 6
createdAt: 2026-12-15T14:58:49.320Z
updatedAt: 2026-12-15T15:20:43.536Z
acceptance:
  - text: "docs/GUIDE.md:170's stale line about state-feed is corrected to the current behaviour: the injected state is compact (digest, open tasks, snapshot, pointers to digest.md/plan.md/coverage.json/snapshot.md/ARCHITECTURE.md; the architecture page text is no longer copied into messages, only its path on change; the hash still covers the raw architecture file), and matches the compact injection shipped in state-feed 0.1.35"
    done: false
  - text: "`node scripts/check-documentation.mjs` is investigated for `undocumented: @deepseek-ai/dsh-session-query-sqlite` (reported by a sibling slot) and fixed in the docs seat's own files if the check is right (e.g. the package/doc row in the registry/index or the doc that names it); if the check is wrong (false positive from a harness package), report the exact rule and line instead of hacking the doc"
    done: false
  - text: "`node scripts/check-documentation.mjs` exit 0, `node scripts/check-file-size.mjs` exit 0, `node scripts/check-portability.mjs` quote (may be red from sibling tarballs — name them), byte budgets of docs/ARCHITECTURE.md respected; never touch/stop :3080/:3081/:3082; no commit; report SHORT ≤15 lines"
    done: false
boardId: task-mxotsxa3-zwyb3w
nonScope: ["no code edits", "no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-DOCTRUTH]
role: DOCS
scope: [docs/GUIDE.md, docs/INDEX.md, docs/ARCHITECTURE.md]
---

Update the docs after the state-feed compact injection (R-DOCTRUTH): fix the stale STATE-FEED line in docs/GUIDE.md:170 to the current compact behaviour (no copied architecture text; pointers; 26 650 → 1 685 bytes), and investigate the check-documentation `undocumented: @deepseek-ai/dsh-session-query-sqlite` finding — fix it in docs-owned files if the check is right, otherwise report the exact false-positive rule/line. Keep checks green. Short report.
