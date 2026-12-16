---
id: TASK-135
kind: task
title: "Update the intake test to the new contract and repack analysis, taskboard, orchestrator"
status: cancelled
revision: 6
createdAt: 2026-12-14T09:30:33.583Z
updatedAt: 2026-12-14T09:59:13.425Z
acceptance:
  - text: "`node --test tests/b13/intake.test.mjs` exits 0 on the new intake contract (the test passes capability and acceptance, and checks the refusal when they are absent)"
    done: false
  - text: "the three touched plugins are repacked and `node scripts/check-portability.mjs` exits 0"
    done: false
  - text: "new tarball versions and sha256 are quoted; no source file is edited"
    done: false
  - text: "tests of the three plugins still pass with the same single known failure (architect-consult-gate fixture)"
    done: false
boardId: task-mxn2nzid-s7ss3w
nonScope: ["no product-source edits — only the test file and the repacks", "no A2 install/restart", "no commit in the workspace unless needed to make the branch clean — then one commit, message quoted"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-INTAKE, R-PACK]
role: BACKEND
scope: [tests/b13/intake.test.mjs, plugins/cc-dsh-analysis-0.1.44.tgz, plugins/cc-dsh-taskboard-0.1.55.tgz, plugins/cc-dsh-orchestrator-0.1.129.tgz]
---

Close the two loose ends of Block B. (1) `tests/b13/intake.test.mjs` calls `draftRequirement` with the old contract (no capability, no acceptance) and is red — update it to the new contract (capability and acceptance are passed, and the refusal when they are missing is asserted). (2) Block B and the earlier prompt-layer batch edited `plugins/analysis`, `plugins/taskboard` and `plugins/orchestrator`, so their tarballs are older than their sources: repack the three with `node scripts/pack-plugin.mjs --dir plugins/<name>` and prove `node scripts/check-portability.mjs` exits 0. Quote every command with its exit code.
