---
id: TASK-012
kind: task
title: "Repack the analysis plugin (0.1.50 is the deployed pre-W1 build)"
status: done
revision: 7
createdAt: 2026-12-10T15:35:22.361Z
updatedAt: 2026-12-10T16:50:08.392Z
boardId: task-mxhpxs1z-hz3esj
chore: true
choreReason: "The deployed analysis plugin is 0.1.50 — the pre-W1 bytes — so the server cannot read the W1 record (unknown key quoteHash) and refuses every close. Repacking is a build artifact, no contract or data change."
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["node scripts/pack-plugin.mjs --dir plugins/analysis -> 0.1.50 -> 0.1.51, plugins/cc-dsh-analysis-0.1.51.tgz sha256 492e5890…, старый cc-dsh-analysis-0.1.50.tgz удалён, plugins/analysis/package.json = 0.1.51", "ls -1 /tmp/dsh-w1/plugins/cc-dsh-analysis-*.tgz -> один файл /tmp/dsh-w1/plugins/cc-dsh-analysis-0.1.51.tgz", "node scripts/kit-update.mjs --check -> exit 0; artifacts plugins=…,cc-dsh-analysis-0.1.51.tgz,…; drift reason=kit-changed action=install-plugins"]
resultSummary: "Плагин анализа перепакован с 0.1.50 до 0.1.51 и разложен в копию развёртывания /tmp/dsh-w1: один архив cc-dsh-analysis-0.1.51.tgz (sha256 492e5890…), старый архив удалён, kit-update --check называет cc-dsh-analysis-0.1.51.tgz (exit 0). Класс объявлен и измерен L1."
role: DEVOPS
scope: [plugins/cc-dsh-analysis-0.1.50.tgz, "the new tarball the packer writes beside it; the packer also writes the new version into plugins/analysis/package.json"]
---

Repack @cc/dsh-analysis so the deployed plugin can read the W1 record shape: run the kit's own packer, confirm the version moved off 0.1.50 (the version the running server reports for the plugin), confirm one tarball remains for the package, and quote what kit-update --check says is pending. Leave the server alone; the owner restarts it and the new bytes load then.
