---
id: TASK-123
kind: task
title: "Repack the two edited plugins and prove the tree gate green"
status: cancelled
revision: 7
createdAt: 2026-12-14T08:51:35.239Z
updatedAt: 2026-12-16T10:50:08.865Z
acceptance:
  - text: "`node scripts/check-portability.mjs` exits 0 with tarball:matches-source passing for every shipped package"
    done: false
  - text: "`node scripts/audit-preset-composition.mjs --surface-lint` exits 0 and prints `surface lint: ok`"
    done: false
  - text: "`node --test plugins/test-cases/test/policy-docs.test.mjs plugins/orchestrator/test/role-spellings.test.mjs` exits 0"
    done: false
  - text: "`make verify` exits 0, or its first failing line is quoted exactly"
    done: false
  - text: "the new tarball names and versions are quoted, and the old tarballs are gone"
    done: false
boardId: task-mxn19w7g-p414yw
nonScope: ["no source edits: profile/cordis.patch.yml, plugins/orchestrator/orchestrator.mjs, plugins/test-cases/test-cases.mjs, plugins/test-cases/README.md, scripts/* are the fix already made", "no convergence of the installed profile and no server restart — that is Block 0.2", "no commit, no git tag"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-PACK, R-CLOSE]
role: BACKEND
scope: [plugins/cc-dsh-orchestrator-0.1.127.tgz, plugins/cc-dsh-test-cases-0.1.73.tgz]
---

Make the tree's packaging agree with its source and run the whole gate. Two plugin packages were edited (`plugins/orchestrator/orchestrator.mjs`, `plugins/test-cases/test-cases.mjs` and its README) and their packed tarballs now differ, so `make verify` fails `tarball:matches-source`. Repack those two with the kit's own tool, then prove the tree green with the gates below, quoting every command, its output and its exit code.
