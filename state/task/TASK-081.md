---
id: TASK-081
kind: task
title: "Panel split: one owner for the duplicated name"
status: done
revision: 6
createdAt: 2026-12-11T11:29:53.799Z
updatedAt: 2026-12-11T11:37:37.631Z
boardId: task-mxiwly82-eg2pss
chore: true
choreReason: "The panel build warns about a duplicate key filterRequirementRows in src/entry.mjs — the mechanical split copied it, and two definitions of one name is the kind of drift the split was meant to end."
nonScope: ["No behaviour change, no new screen, no other module"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["build before: 1 warning (duplicate key filterRequirementRows); after: 0 warnings, stderr empty, exit 0", "bundle diff is exactly one removed line; __test surface 82 keys before and after with the same key order, value types, inject list and apply registrations", "node --test plugins/project-state-panel/test/*.test.mjs → 66 pass, exit 0; portability shows both bundle-fresh rows passing"]
resultSummary: "The duplicated __test key is gone: the panel builds with no warnings, the bundle differs by exactly one line, the 82-key surface is identical in order and values, and the panel suite stays green."
role: BACKEND
scope: [plugins/project-state-panel/src/entry.mjs]
---

Remove the duplicated declaration the panel split left behind: one owner for filterRequirementRows, a warning-free build, and the same bundle surface with the panel suite green.
