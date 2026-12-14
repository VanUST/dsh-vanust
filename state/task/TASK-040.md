---
id: TASK-040
kind: task
title: "E-W3c: pack and install the cheap-fact analysis build"
status: done
revision: 6
createdAt: 2026-12-11T09:01:20.828Z
updatedAt: 2026-12-11T09:06:26.958Z
boardId: task-mxiray1r-x7hn0s
chore: true
choreReason: "The installed analysis plugin 0.1.52 predates analysis_meta, analysis_debt and the imported mask, so the allow rows the profile now names point at tools the installed build does not register."
nonScope: ["No other plugin, no profile edit beyond applying the existing source file", "No restart, no session data"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["node scripts/pack-plugin.mjs --dir plugins/analysis → 0.1.52 → 0.1.53, tarball sha256 1faff362…, exit 0", "installed 0.1.53: analysis_meta 1 hit, analysis_debt 1 hit, AGENT_WRITABLE 4 hits; sha256 analysis.mjs 22e970fa… and store.mjs 30ea5646… equal the archive bytes; node --check exit 0", "kit-update --apply --no-tools --keep-model-config → exit 0; kit-update --check --json → drift null, plan []", "dsh --profile web --dump-config → exit 0, families 1, analysis_meta 1, analysis_debt 1, analysis_schema 1; installed profile sha256 73b482fa… equals the source"]
resultSummary: "@cc/dsh-analysis 0.1.53 is packed and installed: the installed build registers analysis_meta and analysis_debt, carries the imported mask, byte-identical to the archive; the profile is applied and kit-update reports no drift and an empty plan."
role: DEVOPS
scope: [plugins/cc-dsh-analysis-0.1.53.tgz]
---

Ship the cheap-fact build: bump and pack @cc/dsh-analysis to 0.1.53, install and apply the profile, and prove from outside that the installed plugin registers analysis_meta and analysis_debt and that kit-update reports no drift. The server is not restarted.
