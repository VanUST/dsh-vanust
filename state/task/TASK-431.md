---
id: TASK-431
kind: task
title: "DOCS: archive PLAN.md and UX-PLAN.md after plan completion, update registry and links"
status: cancelled
revision: 5
createdAt: 2026-12-16T12:00:52.523Z
updatedAt: 2026-12-16T12:04:18.010Z
acceptance:
  - text: "Owner instruction 2026-12-16: 'после исполнения плана - утилизировать план и ux план (ну или в архив передать)'. The plan is complete (record rev 327, completion ok). Move PLAN.md and UX-PLAN.md into an archive location under docs/ (e.g. docs/archive/PLAN.md and docs/archive/UX-PLAN.md); update docs/INDEX.md rows to the archived paths (or mark them archived per the registry format if it supports it — keep the registry valid) and fix every link in docs/ that points to PLAN.md / UX-PLAN.md so no dead links remain (grep the repository; note docs/ARCHITECTURE.md must stay ≤24576 bytes)"
    done: false
  - text: "verify: `node scripts/check-documentation.mjs` exit 0; a link check over docs/ (lychee --offline or the repo's check) 0 dead links; `node scripts/check-file-size.mjs` exit 0; regenerate the docs registry projection (state/views/docs.json) with the core or the documented command and confirm `stale: []` and the archived paths present — if the projection needs a state command you cannot run, report exactly what remains; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT ≤15 lines: new paths, files edited, checks and exit codes, docs.json state"
    done: false
  - text: "note: after archiving the plan fingerprint changes; the orchestrator will ask the architect to re-record the verdict at the new fingerprint — do not touch docs/analysis/harness-workflow.json"
    done: false
boardId: task-mxq2wv86-p4ahtw
chore: true
choreReason: "Owner: after the plan completes, archive/dispose PLAN.md and UX-PLAN.md. The plan is complete (rev 327, completion ok true, architect verdict approved); DOCS moves both documents to archive and updates the registry and links."
nonScope: ["no edits to docs/analysis/harness-workflow.json or product code", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: DOCS
  sessionId: 0b6cd3d0-34f1-4e4e-a4ca-836f4e1551d1
preset: docs
reqIds: [R-DOCTRUTH]
role: DOCS
scope: [PLAN.md, UX-PLAN.md, docs/INDEX.md, docs/archive/, "docs/ references to the two plans"]
sessions:
  - sessionId: 0b6cd3d0-34f1-4e4e-a4ca-836f4e1551d1
    label: DOCS
    role: DOCS
    status: sleeping
    createdAt: 2026-12-14T08:53:39.041Z
---

Archive PLAN.md and UX-PLAN.md after plan completion: move both under docs/archive/, update docs/INDEX.md and links, regenerate the docs registry projection, verify checks. Short report.
