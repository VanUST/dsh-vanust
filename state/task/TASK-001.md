---
id: TASK-001
kind: task
title: "W0-T1 baseline re-measure (read-only)"
status: done
revision: 7
createdAt: 2026-12-10T14:35:10.729Z
updatedAt: 2026-12-11T14:10:04.085Z
acceptance:
  - text: "Every row of PLAN.md §2.1 is reproduced or corrected with the measured value, the command and a file:line; a differing value is flagged explicitly"
    done: false
  - text: "The gate exit codes are recorded BEFORE any change: make verify, make test, node scripts/check-portability.mjs, node scripts/check-documentation.mjs, node scripts/check-boundaries.mjs --list — each with its exit code and the first failing line"
    done: false
  - text: "The documentation findings of check-documentation are quoted verbatim (the plan expects the three root-document registry rows)"
    done: false
  - text: "The measurement JSON is written to reports/w0-baseline.json and its path is reported"
    done: false
  - text: "HEAD is inspected: does tests/fixtures/plan-autolabel.md exist in HEAD? Its byte size, line count and sha256 — another task needs this"
    done: false
  - text: "What could not be measured is named with the reason (debt needs the restore, which has not run)"
    done: false
boardId: task-mxhnsdd2-x5y576
chore: true
choreReason: "Baseline measurement for the harness-workflow programme before its Analysis Record exists; the plan's W0-T1 row."
nonScope: ["No edits to any tracked file, no git restore/checkout/add/commit/stash", "No server start or restart, no kit-update --apply, no package installs", "No taskboard mutation", "Do not create docs/analysis, do not touch tests/fixtures (another task owns it)"]
owner:
  kind: agent
  label: CONTEXT
preset: gatherer
resultEvidence: ["reports/w0-baseline.json — 18,931 B, 58 facts {key,value,cmd,ev,agree} + gates[] + documentationFindingsVerbatim[]", "git status --porcelain | cut -c1-2 | sort | uniq -c → 1949 D / 19 M / 3 ??; HEAD 1418c5b71a3ed21e694a66a1c2e9baa374f018a1", "make verify → exit 2 at Makefile:159: check-portability tarball:matches-source, 6 changed plugin files not repacked", "make test → exit 2 at step 31 of 183: plugins/designmap/test/viewport.test.mjs:76 ENOENT designmap/pages/workflow.excalidraw", "node scripts/check-documentation.mjs → exit 1, three document_stale rows docs/INDEX.md:18,19,21 (deleted files)", "node scripts/check-boundaries.mjs --list → exit 0, 10 lines", "counts: presetOf 14 sites/9 variants; surfaceAllows 8/2; installPresetGate 6/3; workingDir+agentCwd 10/7; apply() 1322-2418; test-cases/lib vs project-state/lib run-fingerprint.mjs sha256 e3c2d520… identical", "board: .dsh/taskboard.json 5,942,955 B rev 3985, 528 rows = done 427, cancelled 92, review 5, open 2, active 2"]
resultSummary: "Baseline measured on the untouched dirty tree (HEAD 1418c5b7): 1,949 deletions / 19 modifications / 3 untracked; 58 facts in reports/w0-baseline.json each with command and file:line; five gate exit codes recorded; the three check-documentation findings quoted verbatim. 15 snapshot rows reproduced, 9 corrected (file line counts off by one against wc -l, deletions 1,949 not 1,959, board 528 not 526, state/task 1,030 not 1,032, designmap anchors sit under src/). Three gates red, all from the uncommitted tree, none from product code."
role: CONTEXT
scope: [reports/w0-baseline.json]
---

Produce the authoritative baseline for the refactor programme measured on the CURRENT tree before any change. Read-only reconnaissance: every number and every claim carries the exact command and a file:line. PLAN.md §2.1 holds a snapshot (422 files) that must be reproduced or corrected; PLAN.md §2.2 holds the owner-measured tree state that must be confirmed. Where a number differs, give the measured value and the command that produced it. Where it cannot be measured, say so and why — never guess.
