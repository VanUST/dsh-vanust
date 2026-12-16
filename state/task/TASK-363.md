---
id: TASK-363
kind: task
title: "R-SCOPEBUDGET proof closure: accept TEST-035 + TEST-036 runs into the record"
status: cancelled
revision: 4
createdAt: 2026-12-15T16:19:35.160Z
updatedAt: 2026-12-15T16:21:35.284Z
acceptance:
  - text: "The Analysis Record harness-workflow trace for R-SCOPEBUDGET receives the measured runs of TEST-035 and TEST-036 with criteria AC-1 and AC-2."
    done: false
boardId: task-mxowp9mk-xrjtji
inline: true
nonScope: ["no code, doc or data edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
reqIds: [R-SCOPEBUDGET]
resultEvidence: ["TEST-035 case byudzhet-oblasti-izmeryaetsya-pri-zakrytii-prevyshenie-ukhod verified, run mxovwrl0-acz9v-1", "TEST-036 case brif-nazyvaet-byudzhet-oblasti-ekonomicheskoe-revyu-prinimae verified, run mxowapcd-amg5u-1", "ARCH-SCOPE-1 recorded; taskboard 0.153 + orchestrator 0.152; docs ARCHITECTURE CT-BRIEF 24573 B"]
resultSummary: "Proof closure task for R-SCOPEBUDGET: two independent verified cases (TEST-035 taskboard close measurement, TEST-036 orchestrator brief + economy review) measured red on wrong products and green on the current tree; runs handed to the trace."
scope: [plugins/taskboard/, plugins/orchestrator/, tests/cases/, docs/cases/]
---

Close the requirement proof for R-SCOPEBUDGET (Z3 scope budget, ARCH-SCOPE-1): hand the measured runs of the two independent acceptance cases (TEST-035 taskboard close measurement, TEST-036 orchestrator brief + economy review) to the Analysis Record trace via task_close resultRuns. No code edits.
