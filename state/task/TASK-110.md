---
id: TASK-110
kind: task
title: "Profile: the owner draws the map, the architect reports"
status: done
revision: 5
createdAt: 2026-12-11T14:21:23.682Z
updatedAt: 2026-12-11T14:28:42.152Z
boardId: task-mxj2qh9s-viar3e
chore: true
choreReason: "The owner draws the design map alone and the change order gives the architect no write tools, but the profile still grants the architect map editing, drawing and file writing, and still gives the docs preset case recording."
nonScope: ["No change to the plugin code or to the panel", "No change to a role that owns the action being removed from another"]
owner:
  kind: agent
  label: BACKEND
  sessionId: ce818e58-3a26-43d0-8cbb-6298aad86a80
preset: backend
resultEvidence: ["check-role-table exit 0 (architect 0 case verbs, docs 2); policy-docs 6/6; check-preset-configs 133 rows validated", "audit-preset-composition: architect 22 → 18 granted, docs 15 → 14; every other preset unchanged", "a temporary profile that drops case_record from docs alone fails check-role-table, which is why the role map in the plugin moved with the profile"]
resultSummary: "The profile now follows the owner's rule: the architect reads and lints the map but neither edits nor renders it, it writes no files, and the docs preset records no cases — with the role map and its README moved in step so the role-table check stays green."
role: BACKEND
scope: [profile/cordis.patch.yml]
sessions:
  - sessionId: ce818e58-3a26-43d0-8cbb-6298aad86a80
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-11T13:28:24.988Z
---

Make the profile match the owner's rule: only the owner edits the design map, the architect reports instead of writing files, and the docs preset no longer records cases.
