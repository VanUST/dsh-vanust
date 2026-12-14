---
id: TASK-026
kind: task
title: "Point the launcher's session vault at the new directory"
status: done
revision: 6
createdAt: 2026-12-10T18:03:36.713Z
updatedAt: 2026-12-10T18:06:04.126Z
boardId: task-mxhv8gat-wfpn2k
chore: true
choreReason: "The wrapper still passes the old in-repo vault path to the watchdog and the boot snapshot, so the next server start would recreate the in-repo tree and undo the move."
nonScope: ["No change to the watcher or the backup script", "No move of the vault back or forth", "No server or watchdog restart"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["grep -n session-backups scripts/dsh-wrapper.sh → 391:VAULT=\"$HOME/.cache/dsh-kit/session-backups\" (only hit)", "bash -n scripts/dsh-wrapper.sh → syntax-ok", "dry run of the snapshot/watch block prints the four argv lines, all with --backup /home/iustimov/.cache/dsh-kit/session-backups; the check `case \"$VAULT\" in \"$KIT\"/*)` prints OUTSIDE-REPO"]
resultSummary: "The launcher wrapper points every session-backup path at ~/.cache/dsh-kit/session-backups; the dry run shows restore-latest, check, snapshot and the watchdog all receiving the new path, and no path inside the repository remains."
role: DEVOPS
scope: [scripts/dsh-wrapper.sh]
---

Make the vault move survive the next server start: point every session-backup path in the launcher wrapper at ~/.cache/dsh-kit/session-backups, so the watchdog and the boot snapshot never write inside the repository again, and show the argv the wrapper would start without starting it.
