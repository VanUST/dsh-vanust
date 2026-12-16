---
id: TASK-213
kind: task
title: "mountedInPatch counts disabled profile rows as not mounted"
status: cancelled
revision: 6
createdAt: 2026-12-14T12:46:56.015Z
updatedAt: 2026-12-14T13:26:03.321Z
acceptance:
  - text: "`mountedInPatch()` treats a profile row with `disabled: true` as NOT mounted, so the inventory check catches a mismatch like the flash-guard one by itself"
    done: false
  - text: "`node scripts/check-portability.mjs` reports `inventory:matches-disk [PASS]` for the current tree (the unrelated `no-shell-dependent-spawns` finding in the S15 file is outside this task); the touched tests pass"
    done: false
  - text: "no behaviour change elsewhere; quote commands with exit codes; report SHORT: ≤8 lines"
    done: false
boardId: task-mxn9odc8-d6lspf
nonScope: ["no inventory or profile edit", "no other check, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-MODEL]
role: BACKEND
scope: [scripts/lib/portability/common.mjs]
---

Fix the check that missed the flash-guard mismatch: `mountedInPatch()` in `scripts/lib/portability/common.mjs:33` counts a profile row with `disabled: true` as mounted, so an inventory entry `mounted: true` beside a disabled row passed. Make a disabled row count as not mounted so `inventory:matches-disk` catches the class by itself, then run the portability check and quote its exit code (the unrelated `no-shell-dependent-spawns` finding in the S15 file is outside this task). Short report.
