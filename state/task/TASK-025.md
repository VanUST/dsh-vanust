---
id: TASK-025
kind: task
title: "Move session snapshots out of the repo and slow them to 15 minutes"
status: done
revision: 6
createdAt: 2026-12-10T18:00:46.006Z
updatedAt: 2026-12-10T18:05:57.559Z
boardId: task-mxhv4sg0-65tg7h
chore: true
choreReason: "The session watchdog snapshots every 60 s into a directory inside the repository: 36 dirs, 2.5 GB, 219,600 files, +13–15 MB/min, which git, rg and the editor walk on every pass."
nonScope: ["No change to the snapshot format, the restore code or the retention rule", "No deletion of any snapshot: the move is a rename of the whole tree", "No server restart, no profile change"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["git diff scripts/session-watch.mjs: backup default joins homedir()/.cache/dsh-kit/session-backups; --snapshot-every default 60 → 900", "mv of the vault: 15,421 files, 2,610,343,542 B, same device — in-repo tree absent afterwards", "new watchdog PID 3998099 started without flags; first snapshot 20261210-210205 under ~/.cache/dsh-kit/session-backups", "restore of a deleted journal on a hardlinked temp home: RESTORED in 1.14 s, restored sha256 equals the original", "live server PID 3573320 untouched, 3080 answers"]
resultSummary: "Session snapshots now land outside the repository, every 15 minutes: the watchdog defaults to ~/.cache/dsh-kit/session-backups and a 900 s interval, the 2.6 GB in-repo tree was moved there in one rename, and a fresh watchdog (PID 3998099) wrote its first snapshot to the new directory. Restoring a deleted journal still works in 1.14 s."
role: DEVOPS
scope: [scripts/session-watch.mjs, "the in-repo snapshot tree it moves to ~/.cache/dsh-kit/session-backups"]
---

Move the session snapshots out of the repository and slow them down: change the watchdog defaults to a 15-minute interval and a backup directory under ~/.cache/dsh-kit, move the existing in-repo tree there in one rename, restart only the watchdog, and prove the next snapshot lands outside the repository while the 2-second restore of a deleted log still works.
