---
id: TASK-409
kind: task
title: "Proof: batched proofRuns for 8 requirements (coverage fixes + TEST-051..054)"
status: cancelled
revision: 6
createdAt: 2026-12-16T11:02:27.855Z
updatedAt: 2026-12-16T11:16:08.316Z
acceptance:
  - text: "call analysis_upsert with the record's current expectedRev (expect 308), patch {} and proofRuns for the eight ready requirements (linkedTaskId must equal proof taskId; case must cover all criteria): R-DOCSRC case obshchiy-blok-dokumentatsii-v-promptakh-profilya-generiruets run mxq0evf0-g95x3-1 task task-mxoj1sxk-b94d50; R-COMPACT vse-presety-kompaktyatsya-odinakovo-porog-0-8-u-openai-codex run mxq0ewiq-rgr2h-1 task task-mxpvguma-1s1pw6; R-PACK sobrannyy-bandl-sravnivaetsya-s-peresborkoy-raskhozh"
    done: false
  - text: "verify: expect proven 29, unverified 17, ready, errors 0; if any refused quote exact code/message and continue the rest"
    done: false
  - text: "SHORT ≤15 lines; no file edits; no requirement changes; no restart/stop :3080/:3081/:3082; no kit-update; no commit; quote exit codes"
    done: false
boardId: task-mxq0todk-uwflc6
chore: true
choreReason: "Batched proof pass after the tester passes: 4 cases got coveredCriterionIds and 4 requirements got new verified cases (R-LEGACYFIX, R-CHECK, R-DOC, R-DURATION) — record proofRuns in one write."
nonScope: ["no file edits", "no requirement changes", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["record proofRuns for 8 requirements (analysis write only)"]
---

Record proofRuns for the eight ready requirements in one write (R-DOCSRC, R-COMPACT, R-PACK, R-ATTACHINHERIT, R-LEGACYFIX, R-CHECK, R-DOC, R-DURATION) via analysis_upsert expectedRev 308, patch {}; quote outcomes and counts; keep the record ready. Short report.
