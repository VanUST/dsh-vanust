---
id: TASK-209
kind: task
title: "Finish R-MODEL: role-route proof and the profile flash-guard route rule"
status: cancelled
revision: 6
createdAt: 2026-12-14T12:42:04.703Z
updatedAt: 2026-12-14T16:44:49.976Z
acceptance:
  - text: "`node scripts/role-route-proof.mjs` exits 0 with the new rule: an explicit complete provider/model pair is accepted for any preset and a half route is refused"
    done: false
  - text: "the profile's route gate no longer refuses an explicit route the orchestrator named (the `allowedRoutes` / `deniedModels: ['*highspeed*']` rule in `profile/cordis.patch.yml` is removed or delegates to the one owner) — one owner for the route rule, not two"
    done: false
  - text: "`make verify` exits 0 (all 14 checks, including check-preset-configs and check-prompt-budget) and `check-portability` 25/25 after repacking what changed; quote commands with exit codes; report SHORT: ≤12 lines"
    done: false
boardId: task-mxn9i0vp-z95hyu
nonScope: ["no other plugin, no harness seam", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 4f20d9e0-3742-4a30-85f1-5a22b276066e
preset: backend
reqIds: [R-MODEL]
role: BACKEND
scope: [scripts/role-route-proof.mjs, profile/cordis.patch.yml]
sessions:
  - sessionId: 4f20d9e0-3742-4a30-85f1-5a22b276066e
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:41:51.309Z
---

Finish R-MODEL in the two files outside the previous slot: update `scripts/role-route-proof.mjs` (it still expects `gpt-6.2-astra` to be refused) to the new rule — an explicit complete provider/model pair is accepted for any preset, a half route refused — and remove the second copy of the rule in `profile/cordis.patch.yml` (the flash-guard `allowedRoutes` / `deniedModels: ['*highspeed*']` block at lines ~290-316) that would still refuse an explicit route the orchestrator named, so the orchestrator's route owner is the one place that decides. Then run the proof, `make verify` (all 14 checks) and portability, quoting exit codes. Short report.
