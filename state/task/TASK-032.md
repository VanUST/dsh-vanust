---
id: TASK-032
kind: task
title: "E-W1e: repack and install the analysis plugin"
status: done
revision: 6
createdAt: 2026-12-11T08:49:53.998Z
updatedAt: 2026-12-11T08:58:42.164Z
boardId: task-mxiqw5cf-mwgdj1
chore: true
choreReason: "The installed analysis plugin 0.1.51 predates analysis_schema and the tolerant read, so the kit's own new behaviour is invisible in production until the plugin is repacked and installed."
nonScope: ["No other plugin repack, no profile content change beyond what is already in the source file", "No server restart, no session data touch"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["node scripts/pack-plugin.mjs --dir plugins/analysis → 0.1.51 → 0.1.52, tarball sha256 49e5ec92…, exit 0", "installed @cc/dsh-analysis 0.1.52: analysis_schema 1 hit, tolerateUnknownKeys 8 hits; sha256 of installed analysis.mjs (9d33d9f2…) and store.mjs (30ea5646…) equal the archive bytes", "node scripts/kit-update.mjs --apply --no-tools --keep-model-config → exit 0, restart=required; then kit-update --check --json → drift null, plan []", "dsh --profile web --dump-config → exit 0, analysis_schema shown in families.orchestrator.allow"]
resultSummary: "@cc/dsh-analysis 0.1.52 is packed and installed: the installed plugin registers analysis_schema and carries the tolerant read, byte-identical to the archive; the profile is applied and kit-update --check reports no drift and an empty plan."
role: DEVOPS
scope: [plugins/cc-dsh-analysis-0.1.52.tgz]
---

Ship the analysis plugin's new behaviour: bump @cc/dsh-analysis, pack it with the kit's packer, install it into the live profile home, apply the pending profile file, and prove from outside that the installed plugin registers analysis_schema and carries the tolerant read while kit-update reports no plugin drift. The server is not restarted; name that the change is live at the next start.
