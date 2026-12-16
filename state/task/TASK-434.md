---
id: TASK-434
kind: task
title: "Windows compatibility analysis: what breaks on Windows and minimal fixes"
status: cancelled
revision: 5
createdAt: 2026-12-16T12:06:57.756Z
updatedAt: 2026-12-16T12:09:04.433Z
acceptance:
  - text: "Owner instruction 2026-12-16: 'небольшой анализ windows совместимости - что бы все там тоже работало'. Produce a concise Windows-compatibility analysis of the kit: which parts are meant to run on Windows (the `dsh web` runtime with profile/installed plugins: taskboard, analysis, orchestrator, state-feed, project-state, project-state-panel, test-cases, proof-guard, role-model, codex-signin, etc.; kit-update/pack/check scripts; the kit's own tests and verification scripts) and which are dev-machine only (systemd test units, POSIX shell deployment). Scan with grep/glob/bash read-only: hardcoded POSIX paths (`/tmp`, `/home`, `$HOME` assumptions in product paths), path separators, `path.join` vs string concatenation with `/`, shell invocations via `child_process` (`exec`, `spawn` with `sh -c`, `bash`, `systemctl`, `ps`, `ss`, `lsof`, `rm`, `cp`, `mkdir -p`), signals (`SIGTERM`/`SIGKILL`), `chmod`/symlinks/exec bits, shebang `#!/usr/bin/env node`, line-ending assumptions (`\\n` split, `\\r\\n`), case-sensitive filenames, reserved Windows names, `process.env.HOME` vs `USERPROFILE`, `~/.npm/dsh` and `~/.dsh` home resolution, atomic rename/lock semantics, long path limits, `cmd.exe` vs `sh` in npm scripts (`VAR=value cmd`, `&&`), `node --test` glob passthrough, zstd dependency, WebSocket/proxy envs"
    done: false
  - text: "report findings ranked: BLOCKER (runtime fails on Windows: e.g. command paths, profile location, spawning shell scripts, file locking) / DEGRADED / DEV-ONLY (scripts only used on this Linux machine); for each a concrete minimal fix with file:line; name what is already portable and what can only be verified on a real Windows machine (no Windows here). Keep it small and actionable: ≤40 lines, top-10 findings + a short 'what already works' list; read-only: no file edits; no commit; no restarts; cite file:line for every claim"
    done: false
boardId: task-mxq34ohq-6qkr23
chore: true
choreReason: "Owner instruction 2026-12-16: a small Windows-compatibility analysis so the kit also works on Windows."
nonScope: ["no file edits", "no commit, no restarts, no kit-update"]
owner:
  kind: agent
  label: REVIEWER
  sessionId: 5ae73c73-1d27-4ec6-8917-8dd2ebb5e30c
preset: reviewer
role: REVIEWER
scope: ["read-only Windows compatibility analysis (code scan, no edits)"]
sessions:
  - sessionId: 5ae73c73-1d27-4ec6-8917-8dd2ebb5e30c
    label: REVIEWER
    role: REVIEWER
    status: sleeping
    createdAt: 2026-12-14T11:10:57.443Z
---

Small Windows-compatibility analysis of the kit: scan for POSIX-only assumptions in the runtime path (dsh web + profile plugins + kit-update/pack) and tests, rank BLOCKER/DEGRADED, give minimal fix with file:line, list what works and what needs real Windows verification. Read-only; ≤40 lines.
