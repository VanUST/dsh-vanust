---
id: TASK-398
kind: task
title: "P6 fix (L0): PLAN.md proof-status counts after proof pack (architect blocker)"
status: cancelled
revision: 6
createdAt: 2026-12-16T10:17:47.911Z
updatedAt: 2026-12-16T10:46:57.341Z
acceptance:
  - text: "PLAN.md proof-status rows corrected to the record as of 2026-12-16 rev 307: 46 requirements, 19 proven, 27 unverified, 44 cases (37 verified, 6 unverified, 1 superseded, 0 stale); the stale phrase '2 proven / 40 verified cases / proof pack BLOCKED' replaced with the current status note: 19 proven through TEST-035..044 and fresh runs, 27 unverified with the three named non-automatable criteria (R-PLANVIEW AC-3 design document; R-NAV AC-2 and R-NAV2 AC-2 structural invariants — pending owner decis"
    done: false
  - text: "only PLAN.md edited (unregistered; docs preset guard refuses it, BACKEND writes it); `node scripts/check-documentation.mjs` exit 0; `node scripts/check-file-size.mjs` exit 0; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; report SHORT ≤12 lines stating the lines changed"
    done: false
boardId: task-mxpz7smp-kdupmc
chore: true
choreReason: "Architect review blocker: PLAN.md is stale against the tree (says proof pack BLOCKED, 2 proven, 40 verified cases while the record has 19 proven and 44 cases); the docs preset guard refuses this unregistered file, so a BACKEND writes it. The debt gate refuses L1/L2 tasks while 27 requirements are unproven, so this doc-text chore runs as L0."
nonScope: ["no edits outside PLAN.md", "no registration of PLAN.md in docs/INDEX", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
role: BACKEND
scope: [PLAN.md]
---

P6 upkeep after the proof pack: update PLAN.md so its proof-status rows match the record (rev 307: 19 proven of 46, 27 unverified, 44 cases 37 verified 6 unverified 1 superseded 0 stale), remove the stale '2 proven / 40 verified cases / proof pack BLOCKED' wording, state what remains pending (three named non-automatable criteria awaiting owner decision; remaining unverified requirements proof or deferral; architectVerdict not yet recorded). PLAN.md only; checks quoted. Short report.
