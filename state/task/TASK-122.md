---
id: TASK-122
kind: task
title: "Prove the prompt-layer change and finish the one-plan merge"
status: done
revision: 6
createdAt: 2026-12-14T08:49:22.281Z
updatedAt: 2026-12-14T09:17:05.975Z
acceptance:
  - text: "PLAN-EXTRA.md is gone and `git status --porcelain PLAN-EXTRA.md` shows the deletion, with no reference to it left outside state/ records"
    done: false
  - text: "check-prompt-playbooks exits 0 and prints one persona line per preset plus the preset-with-case-tools line"
    done: false
  - text: "check-prompt-budget exits 0 and quotes the max prefix in bytes, the architect prefix in bytes, and the absence of any retired-rule finding"
    done: false
  - text: "check-role-table and audit-preset-composition --surface-lint exit 0"
    done: false
  - text: "node --test plugins/test-cases/test/policy-docs.test.mjs and plugins/orchestrator/test/role-spellings.test.mjs exit 0"
    done: false
  - text: "make verify exits 0 (or its first failing line is quoted exactly)"
    done: false
boardId: task-mxn170oi-i7l5oi
nonScope: ["no edits, no restarts, no new files", "no fixing a red gate — report it"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-CLOSE, R-SEAT, R-DOC]
role: TESTER
scope: [PLAN-EXTRA.md]
---

Prove the prompt-layer change of 2026-12-14 and finish the one-plan merge. Two jobs: (1) delete `PLAN-EXTRA.md` — the owner asked for one plan file and its content is now carried in `PLAN.md` — after a grep shows nothing outside `state/` records still names it; (2) run the tree gates and the two tests that cover the changed surfaces, quoting each command with its exit code and output.
