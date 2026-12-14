---
id: TASK-006
kind: task
title: "W1-T5 (third brief) re-measure both cases after W1-T3"
status: done
revision: 15
createdAt: 2026-12-10T14:48:40.505Z
updatedAt: 2026-12-10T17:12:09.078Z
boardId: task-mxho9rbk-ixrhwf
nonScope: ["No product code, no driver changes, no new case", "Do not re-record the wrong-product red: it stays as saved"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-001, REQ-002]
role: TESTER
scope: [docs/cases/agent-submission-mints-a-proposal-and-a-draft-not-an-owner-b.json, "the same run rewrites the second case's run record, docs/cases/agent-patch-of-an-owner-field-is-refused-by-name-a-human-pat.json"]
steps: ["Read the two requirements, their criteria and the current authority code path", "Write one driver that proves the expected behaviour and can fail (honour a negative control)", "Copy HEAD 1418c5b7 to a temporary directory, byte-verify it, run the same driver there and record the red run with its exit code", "Record both cases through the case library with testPath, runCommand, criterion ids, realism source and the linked implementing task", "Report the red evidence and the exact green command the implementer and the later measurement will run"]
stepsDone: 0
---

Re-measure the two W1 acceptance cases on the current tree so their runs stop being stale: the plugin bytes changed after the last runs (W1-T3 edited store.mjs) and the board refuses a close on a run whose surface hash no longer matches. Run both cases through the case library, record the fresh runs, and report ids, exit codes, covered criteria and the surface hash they carry. Touch nothing else.
