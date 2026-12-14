---
id: TASK-038
kind: task
title: "E-W3b: mount analysis_meta and analysis_debt"
status: done
revision: 6
createdAt: 2026-12-11T08:58:37.777Z
updatedAt: 2026-12-11T09:01:24.934Z
boardId: task-mxir7g5t-agbctm
chore: true
choreReason: "analysis_meta and analysis_debt are registered but absent from the profile's family row, so the root session cannot see the facts the addendum just made cheap."
nonScope: ["No plugin code, no docs, no restart", "No other family row"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["profile/cordis.patch.yml: analysis_debt and analysis_meta added to families.orchestrator.allow (sha256 bcdc7f39… → 73b482fa…)", "dsh --profile web --dump-config --patch profile/cordis.patch.yml → exit 0, analysis_meta 1, analysis_debt 1; clean dump from a temp home shows one families block with both", "node scripts/check-preset-configs.mjs → 134 rows, 0 refused, exit 0; check-role-table exit 0"]
resultSummary: "The orchestrator family's allow row now names analysis_meta and analysis_debt, and both appear in the dumped profile; the tools become callable once the analysis plugin is repacked."
role: DEVOPS
scope: [profile/cordis.patch.yml]
---

Mount the new cheap-fact tools: name analysis_meta and analysis_debt in the orchestrator family's allow row and show them in the dumped profile, naming that they go live at the next start.
