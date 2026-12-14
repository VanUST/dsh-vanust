---
id: TASK-014
kind: task
title: "Close the three reproducible rows headlessly"
status: done
revision: 15
createdAt: 2026-12-10T15:56:11.405Z
updatedAt: 2026-12-10T16:52:56.419Z
boardId: task-mxhqolmu-cl2cb6
chore: true
choreReason: "Closures are refused in-process because the live server runs the pre-W1 analysis plugin; the headless accept-task against the copied home is the sanctioned path that uses the new plugin without a restart."
nonScope: ["W1-T3, W1-T5 and W2-T0 stay open: they have no case of their own", "No record or case edits"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["accept-task (home /tmp/dsh-w1, profile web) → W1-T6 done rev 11, fix row done rev 9, rename row done rev 13, each EXIT 0", "before closing, each evidence reproduced: check-documentation 0, check-glossary 0, analysis tests 71/71, OWNER-ADDENDUM sha256 6309b56d…, docs/INDEX.md row present, record rev 10 with R-AUTH dd9146b8… and R-WRITE 706debe5… proven"]
resultSummary: "The batch row that closed six W1 rows headlessly is done: W1-T1/T2 with their fresh runs, W1-T6, the repack, the accept-task fix and the addendum registration all moved to done through the copied deployment with the 0.1.51 plugin, each after its evidence reproduced."
role: BACKEND
scope: [.dsh/taskboard.json, "the same board through the headless accept path"]
steps: ["Read `node scripts/accept-task.mjs --help` and the two case ids/runs from reports/w1-basis-verify.json and the case library", "Close W1-T1: --home /tmp/dsh-w1 --profile web --cwd /home/iustimov/dsh-kit --id task-mxho9k2w-9ppp4o --run agent-submission-mints-a-proposal-and-a-draft-not-an-owner-b:mxhp7y8d-yttt7-1:AC-1,AC-2,AC-3 --summary ... --evidence ...", "Close W1-T2 the same way with case agent-patch-of-an-owner-field-is-refused-by-name-a-human-pat and run mxhp82k4-y0yda-1 covering AC-1,AC-2", "Close W1-T6 (task-mxhoum9l-1slmu1) and the repack row (task-mxhpxs1z-hz3esj) on their proof evidence, no runs", "After each: read the row status and the record requirement status; quote both"]
stepsDone: 0
---

Close the three rows whose evidence reproduces, through the headless accept path against the copied deployment: W1-T6 (documentation), the accept-task fix row, and the owner's addendum registration row. Quote every command, exit code and resulting status.
