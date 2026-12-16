---
id: TASK-439
kind: task
title: "Backward compat: ~/.dsh alias to legacy home so bare dsh web shows old projects"
status: cancelled
revision: 5
createdAt: 2026-12-16T12:17:48.025Z
updatedAt: 2026-12-16T12:20:16.590Z
acceptance:
  - text: "Owner hard requirement: after the update old projects must still appear after a bare `dsh web` (owner never runs wrappers — only plain `dsh web`). Backend reported the gap: harness resolveDshHome() (in the harness package dsh-home-paths) without DSH_HOME chooses ~/.dsh, while an old installation has profiles + sessions + storages/workspace.json in legacy ~/.npm/dsh; a bare dsh web would create an empty ~/.dsh and hide old workspaces. Fix in the KIT (not the harness package): add a compatibility alias step to kit-update and the start scripts: when DSH_HOME is unset, ~/.dsh does not exist (or has no profiles) AND legacy home (~/.npm/dsh) exists with profiles (and ideally storages/workspace.json), create a directory link ~/.dsh -> legacy (~/.npm/dsh): symlinkSync('dir') on POSIX, junction ('junction') on win32; print/report it in --check as would-create and in --apply as created; never clobber an existing ~/.dsh with anything inside; if ~/.dsh exists non-empty without profiles print a clear warning naming DSH_HOME and the legacy path instead of guessing"
    done: false
  - text: "call it from kit-update --apply (and --check diagnostic) and from start.sh/start.ps1 before launching dsh web; idempotent (second run reports present, writes nothing); tests in scripts/test with temp HOME/legacy dirs simulating the old layout (legacy ~/.npm/dsh with profiles/web and storages/workspace.json, no .dsh → link created; second run idempotent; existing .dsh with profiles untouched; existing empty/non-profile .dsh warned not clobbered; DSH_HOME set skips alias)"
    done: false
  - text: "on this real machine verify the outcome without restarting :3080: ensure ~/.dsh did not exist before, legacy /home/iustimov/.npm/dsh has profiles/web and storages/workspace.json (confirm workspace registry lists the old project /home/iustimov/dsh-kit); run the new check/apply path so the alias ~/.dsh -> /home/iustimov/.npm/dsh exists; then prove with the harness's own resolveDshHome()/home resolution that a bare dsh web would resolve /home/iustimov/.dsh and that profiles/web + storages/workspace.json are visible through it (quote commands, ls -la, node checks, exit codes); do NOT start/restart/stop :3080/:3081/:3082; do NOT touch the running server; no commit"
    done: false
  - text: "run tests: scripts/test/*.test.mjs, check-chain, check-file-size (--write-baseline if needed report), check-portability; report SHORT ≤18 lines: files changed, alias created path, tests/exit codes, proof that old project list resolves through the alias, anything skipped"
    done: false
boardId: task-mxq3ilp4-p9bd2r
chore: true
choreReason: "Owner requirement: after the update old projects must appear in the client after a bare `dsh web`, not disappear. The harness resolves home ~/.dsh without DSH_HOME while old installs keep profiles/sessions/workspace.json in ~/.npm/dsh; add a kit compatibility alias ~/.dsh -> legacy home and prove old workspaces resolve through it."
nonScope: ["no edits inside the harness package ~/.npm/node", "no server restarts (:3080/:3081/:3082 untouched), no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 5be9b2c8-b66d-465b-a8f4-3a708ce240c2
preset: backend
reqIds: [R-HOST]
role: BACKEND
scope: ["backward-compat home alias in kit-update/start scripts + tests + real alias creation"]
sessions:
  - sessionId: 5be9b2c8-b66d-465b-a8f4-3a708ce240c2
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-16T11:03:39.507Z
---

Backward compatibility for bare `dsh web`: create a safe ~/.dsh -> legacy ~/.npm/dsh alias in kit-update/start scripts when ~/.dsh has no profiles and legacy has them, with tests; on this machine create the alias and prove old profiles + workspace registry resolve through ~/.dsh; :3080 untouched; no commit. Short report.
