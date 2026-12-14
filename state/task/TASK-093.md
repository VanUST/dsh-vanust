---
id: TASK-093
kind: task
title: "Verify the restarted server runs the installed build"
status: cancelled
revision: 7
createdAt: 2026-12-11T12:49:27.887Z
updatedAt: 2026-12-11T13:52:12.737Z
boardId: task-mxizgaem-er0aul
chore: true
choreReason: "The server was restarted after the host-kit install; whether the running build now matches the profile and loads the adapter has to be measured from outside."
nonScope: ["No restart, no source change, no docs"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: [state/views/index.json]
---

Confirm the restarted server runs the installed build: quote its start time, the plugin versions it loaded, whether the host adapter loads, and the drift block, so the incident's cause is closed by measurement.
