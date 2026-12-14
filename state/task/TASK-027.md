---
id: TASK-027
kind: task
title: "Install the fixed launcher copy"
status: done
revision: 6
createdAt: 2026-12-10T18:05:14.630Z
updatedAt: 2026-12-11T08:47:40.577Z
boardId: task-mxhvajk5-kq661h
chore: true
choreReason: "The installed launcher copy still carries the old in-repo vault path; the kit's own updater rewrites it without a server restart, and without it the move survives only when start.sh applies."
nonScope: ["No --apply, no profile change, no snapshot move", "No Windows wrapper (out of this row)"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["node scripts/kit-update.mjs --install-launcher --json → ok:true, launcher /home/iustimov/.npm/dsh/bin/dsh, exit 0", "grep line 391 of the installed copy → VAULT=\"$HOME/.cache/dsh-kit/session-backups\"; sha256 e3ba4cd2…", "bash -n on both copies → syntax ok; diff of the source with @KIT_DIR@ baked in against the installed copy → identical", "live server PID 3573320 and watchdog PID 3998099 untouched; 3080 answers 401"]
resultSummary: "The installed launcher carries the fixed vault path and parses; it equals the source with the kit path baked in, so the next start reads the new path. Neither the server nor the watchdog was restarted."
role: DEVOPS
scope: [/home/iustimov/.npm/dsh/bin/dsh]
---

Install the fixed launcher: run the kit's own launcher install, then show that the installed copy carries the vault path outside the repository and parses, while the server and the watchdog keep running.
