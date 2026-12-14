---
id: TASK-043
kind: task
title: "E-W2c: mount and install the delta tool"
status: done
revision: 6
createdAt: 2026-12-11T09:06:22.717Z
updatedAt: 2026-12-11T09:09:19.388Z
boardId: task-mxirheve-hs50lm
chore: true
choreReason: "analysis_delta, the revision-carrying answers and the delta store path are on disk only: the profile does not mount the tool and the installed build predates it."
nonScope: ["No other plugin, no docs", "No restart, no session data"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["profile/cordis.patch.yml: analysis_delta added to families.orchestrator.allow (73b482fa… → 184e2378…); dsh --profile web --dump-config → exit 0, families 1, analysis_delta 1 at line 1635", "pack-plugin → 0.1.53 → 0.1.54, tarball sha256 488c0fe0…; installed 0.1.54: analysis_delta 1 hit, delta 7 hits in store.mjs; sha256 67bf29bc… / de3d4791… equal the archive bytes", "kit-update --apply --no-tools --keep-model-config → exit 0; kit-update --check --json → drift null, plan []; installed profile sha256 equals the source"]
resultSummary: "analysis_delta is mounted in the profile and shipped in @cc/dsh-analysis 0.1.54: the installed build registers the tool and carries the delta path, byte-identical to the archive, and kit-update reports no drift."
role: DEVOPS
scope: [plugins/cc-dsh-analysis-0.1.54.tgz]
---

Ship the delta: name analysis_delta in the orchestrator family's allow row, repack @cc/dsh-analysis to 0.1.54, install and apply, and prove from outside that the dumped profile names the tool and the installed build registers it, with kit-update reporting no drift.
