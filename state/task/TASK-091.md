---
id: TASK-091
kind: task
title: "Docs: name host-kit, move the change order out of the root"
status: done
revision: 6
createdAt: 2026-12-11T12:38:45.143Z
updatedAt: 2026-12-11T13:50:00.364Z
boardId: task-mxiz2i2a-3xcm9v
chore: true
choreReason: "The documentation check is red on three findings caused by this session's changes: README does not name the new host-kit plugin, and the two change-order files sit in the root under ephemeral names."
nonScope: ["No change to the plan documents' content", "No code, no plugin"]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["node scripts/check-documentation.mjs → documentation ok, exit 0 (30 plugins, all named; the two AUDIT rows predate this work)", "PLAN_EXTRA_2.md and PLAN_EXTRA_3.md moved to notes/changes/ with identical sha256 (bede1d71…, afe2f2f2…); the root holds neither", "docs/INDEX.md architecture row date 2026-12-08 → 2026-12-11; check-role-table and check-glossary exit 0"]
resultSummary: "The documentation check is green: README names the host adapter in its plugin catalogue, the two change-order files moved out of the root with their bytes intact, and the registry's architecture row carries the current date."
role: DOCS
scope: [README.md]
---

Clear the three documentation findings this session created: name the host adapter in the plugin table, move the two change-order files out of the root without changing their bytes, refresh the architecture row's date, and leave the documentation check green.
