---
id: TASK-094
kind: task
title: "Drift: the profile hash must not count the launcher's own files"
status: done
revision: 5
createdAt: 2026-12-11T12:51:48.050Z
updatedAt: 2026-12-11T13:03:07.324Z
boardId: task-mxizj31t-4y9o3y
chore: true
choreReason: "The drift block reads behind forever because the hash covers files the launcher itself writes at start (cordis.yml) and files written after the state snapshot, so the signal no longer means 'the running build is older'."
nonScope: ["No profile file change, no restart, no panel change"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 5ab0be4c-a853-4a48-a8a6-55a4a3fcaa07
preset: backend
resultEvidence: ["one fixture, old code: 9a8b1791 twice, then 32bddee6 after a pnpm-style write; new code: bf8e3db0 before and after the same write", "end to end through the real installer state builder, the real --profile-hash and the real projection: unchanged profile in-sync 0, after the pnpm write in-sync 0, plugin version change behind 1, hand edit of cordis.patch.yml behind 1", "tests/b2 12 pass, tests/b22 7 pass, state-feed 29 pass, project-state 82 pass; kit-update --check reports drift null"]
resultSummary: "The profile fingerprint now covers only the two files the kit writes before the state snapshot, so an install no longer makes a fresh restart look behind, while a changed plugin version or a hand-edited profile file still reads behind."
role: BACKEND
scope: [scripts/lib/profile-hash.mjs]
sessions:
  - sessionId: 5ab0be4c-a853-4a48-a8a6-55a4a3fcaa07
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-11T12:24:16.898Z
---

Make the drift signal mean what it says: the profile hash must ignore files the launcher writes at start, so a server started on an unchanged profile reads in-sync, while a real change still reads behind.
