---
id: TASK-440
kind: task
title: "DEVOPS: apply Windows-fix versions + commit/push all changes"
status: cancelled
revision: 5
createdAt: 2026-12-16T12:20:29.561Z
updatedAt: 2026-12-16T12:21:24.051Z
acceptance:
  - text: "sync the installed profile with the Windows-fix batch: run `node scripts/kit-update.mjs --check --json` first (expect designmap 1.0.17, test-cases 0.1.93, taskboard 0.1.156, papers 0.1.12, notify 1.1.8, rtk 0.1.16 in the plan plus any script changes are in-repo not installed) then `node scripts/kit-update.mjs --apply --port <free>` (try a free port, e.g. 3084; if apply refuses under the running :3080, quote the exact refusal and stop, do NOT stop :3080 — the owner restarts by plain dsh web); restart only :3082 if it exists/is managed by us? (you may leave :3082 as is and report; do not touch :3080/:3081)"
    done: false
  - text: "commit ALL remaining workspace changes (Windows fixes W-1..W-7, home alias script, tests, version bumps/tarballs, state ledger) following the repo style and push to origin/harness-workflow-baseline (`git push`, no force); guard against secrets; quote git log -2 --oneline, push output, ls-remote head; note any files still modified by running bookkeeping (state/views) at the end"
    done: false
  - text: "verify `node scripts/check-drift.mjs` and `node scripts/kit-update.mjs --check --json` and quote; NEVER touch/stop/signal :3080 or :3081; no source edits; no kit-update --apply if it refuses under the running server; report SHORT ≤15 lines: apply plan/result, installed versions, commit hash, push output, drift state"
    done: false
boardId: task-mxq3m2r3-1k6uf9
chore: true
choreReason: "Windows compatibility fixes + backward-compat home alias are in the tree and plugins repacked; apply the new versions to the installed profile (if the running :3080 allows), commit and push all changes (owner earlier asked to push all changes)."
nonScope: ["no restart/stop :3080 or :3081", "no force push, no secret commit, no source edits"]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 64956dfd-b7f9-46c1-9e52-61f707d84614
preset: devops
role: DEVOPS
scope: ["apply new plugin versions to profile + git commit+push of Windows/home-alias batch"]
sessions:
  - sessionId: 64956dfd-b7f9-46c1-9e52-61f707d84614
    label: DEVOPS
    role: DEVOPS
    status: sleeping
    createdAt: 2026-12-15T13:03:49.150Z
---

Apply the Windows-fix plugin versions to the installed profile if allowed (quote refusal otherwise), then commit and push all Windows-fix/home-alias/doc/state changes to origin/harness-workflow-baseline without force; report versions, drift, commit hash, push output. Short report.
