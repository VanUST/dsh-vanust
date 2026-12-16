---
id: TASK-416
kind: task
title: "DEVOPS: sync fixed plugins (repack/apply), restart only :3082, run verify/tests"
status: cancelled
revision: 7
createdAt: 2026-12-16T11:16:34.882Z
updatedAt: 2026-12-16T11:51:18.609Z
acceptance:
  - text: "sync the installed profile with the changed plugins and prove it on the TEST instance :3082 only (NEVER touch/stop/signal :3080 or :3081): check current package versions and bump patch versions of every plugin changed in this batch whose source differs from its packed tarball (at least analysis, state-feed, project-state, project-state-panel; taskboard 0.155 and orchestrator 0.153 are already packed by their tasks) — run the repo's pack/portability check (`node scripts/check-portability.mjs` or"
    done: false
  - text: "restart only the test instance on :3082 (unit dsh-web-3082-5, pid 658669) with the newly applied build using the repo's documented command; verify HTTP 200 on http://127.0.0.1:3082 and quote the response; check `node scripts/check-drift.mjs` or `node scripts/kit-update.mjs --check --json` and report what is installed vs running (the owner's :3080 is expected to be behind until the owner restarts it — do NOT restart it)"
    done: false
  - text: "run boundary checks on the current tree without depending on :3080: `make verify` (expect check-drift red if it compares the live :3080; quote the rest) and the unit test runner without check-drift (`node scripts/test-all.mjs` or make test if Makefile change is loaded; report counts and exit codes); do NOT run any deployment that stops :3080/:3081; no commit; never print secrets; report SHORT ≤20 lines: versions bumped/packed, apply output, :3082 HTTP, check-drift state, verify/test results and"
    done: false
boardId: task-mxq1b6d1-q438zl
chore: true
choreReason: "The fix batch changed six plugins in the tree (taskboard/orchestrator packed; analysis/state-feed/project-state/project-state-panel unpacked; check-portability 24/25 failed on stale tarballs); the installed profile and test instance :3082 must be synced and boundary checks rerun. Owner's :3080 must not be restarted."
nonScope: ["no restart/stop/signal :3080 or :3081", "no docs edits", "no commit, no secrets printed"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: ["pack + apply changed plugins to installed profile, restart test instance :3082, run boundary checks (no :3080/:3081 restart)"]
---

Sync the installed profile with the fix batch (bump versions of changed plugins, repack until check-portability passes, kit-update --apply --port 3082), restart only the :3082 test instance and verify HTTP 200, run make verify and the unit test runner (without drift dependency) and report results with exit codes; :3080/:3081 untouched; no commit.
