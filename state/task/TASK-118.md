---
id: TASK-118
kind: task
title: "Document: the exact system prompt of every preset"
status: done
revision: 5
createdAt: 2026-12-14T08:29:49.276Z
updatedAt: 2026-12-14T08:36:42.520Z
boardId: task-mxn0hxzx-hk0rdd
chore: true
choreReason: "A reviewer asked for the honest, byte-for-byte system prompt each preset receives, plus its dynamic parts; nothing in the tree states it, and the profile is the only partial source."
nonScope: ["No change to any prompt, persona or profile row: this row documents what exists", "No plugin code change"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 91a6ead1-702f-4f41-84bc-a094a4ed7512
preset: backend
resultEvidence: ["PRESET-PROMPTS.md: 55 873 bytes before the appendix, 425 lines, measured byte counts and sha256 for fourteen recorded compositions (orchestrator 48 514 B, tester 20 465 B, backend 19 642 B, critic 19 469 B, devops 18 026 B, and the rest)", "notes/prompts/ holds each preset's first system message verbatim, plus reminders.md with the user-role messages and their seq and hashes", "node notes/prompts/probe.mjs → fourteen rows of preset, session id, bytes and hash, exit 0", "variability measured on one devops session: four system messages across turns, 18 026 → 18 105 → 18 064 → 17 565 bytes, and the only changed block was project:rules", "the brief's premise corrected by measurement: state-feed, the skill catalog, AGENTS.md, runtime-context and time-context arrive as user-role reminders, not as system-prompt sections"]
resultSummary: "The prompt record exists: for fourteen recorded compositions the document gives the exact text the model received with its byte count and hash, separates the three owners of the text from the two delivery channels, quotes every static persona verbatim, and describes each dynamic section by its template, source and variability."
role: BACKEND
scope: [PRESET-PROMPTS.md]
sessions:
  - sessionId: 91a6ead1-702f-4f41-84bc-a094a4ed7512
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-11T14:26:51.739Z
---

Write the honest prompt record: for each preset, the exact text the model receives, which parts are static and which are assembled per step, the source and variability of every dynamic part, and the measured byte count and hash of the real composition.
