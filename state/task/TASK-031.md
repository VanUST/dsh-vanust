---
id: TASK-031
kind: task
title: "E-W1d: mount analysis_schema in the profile"
status: done
revision: 6
createdAt: 2026-12-11T08:47:38.528Z
updatedAt: 2026-12-11T08:50:03.604Z
boardId: task-mxiqt07w-9pihde
chore: true
choreReason: "analysis_schema is registered but not named in the profile's tool-family row, so the root session's family gate filters it out and the new door is invisible in production."
nonScope: ["No plugin code, no docs, no restart", "No change to any other family row"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["profile/cordis.patch.yml: `- analysis_schema` added to families.orchestrator.allow (one line; sha256 9e33a082… → bcdc7f39…)", "dsh --profile web --dump-config --patch profile/cordis.patch.yml → exit 0, grep -c analysis_schema = 1, shown in families.orchestrator.allow", "node scripts/check-preset-configs.mjs → 134 rows validated, 0 refused, exit 0; node scripts/check-role-table.mjs → role table ok, exit 0"]
resultSummary: "The profile names analysis_schema in the orchestrator family's allow row and the dumped profile shows it mounted once; the kit's preset and role-table checks pass. The tool stays invisible until the analysis plugin is repacked and installed."
role: DEVOPS
scope: [profile/cordis.patch.yml]
---

Put analysis_schema in the profile's analysis-family tool row so the root session can call the new schema door, and show from the dumped profile that it is mounted. Name that it becomes live at the next server start.
