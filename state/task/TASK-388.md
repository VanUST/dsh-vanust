---
id: TASK-388
kind: task
title: "Proof pack: case_verify per requirement on fresh green runs"
status: cancelled
revision: 6
createdAt: 2026-12-16T09:42:16.262Z
updatedAt: 2026-12-16T09:46:00.184Z
acceptance:
  - text: "for every requirement/case with a fresh green run (table in constraints), record the per-requirement tester verdict with the case library's case_verify verb, naming the requirement, the case and THAT fresh green runId (and the linked implementing task if the verb asks); the analysis rule reads verdicts[] per requirement+runId, so old verdicts naming old runs do not count — record a new verdict for each fresh run; do not change requirement text, commands or checks"
    done: false
  - text: "fresh green runs to verdict (requirement | case | green runId): R-ANSWER trebovanie-iz-dokumenta-lozhitsya-v-zapis-podtverzhdennym-pr mxpxthq3-qqi7s-1; R-BRIEFCTX brif-neset-vyderzhku-pravil-iz-oblasti-zadachi-ne-dlinnee-12 mxpxtj12-369wz-1; R-CHAIN zagolovok-modulya-obyavlyaet-trebovaniya-i-proverku-zhurnal mxpxttj2-987u7-1; R-CLOSE compact-task-update-close-by-run-reference-no-case-run-in-th mxpxu4fo-v3kk7-1, a-requirement-cannot-close-without-a-critic-verdict-naming-i mxpxv8j7-q6ay3-1, one-ca"
    done: false
  - text: "also fix the two earlier-linked cases not in the last batch if their reds do not satisfy FR6: task-wait-wakes-on-a-neighbour-task-s-change-and-still-retur (R-WAIT, task-mxn215sa) had a negative-control red earlier — record a wrong-product red (old product /tmp/wrong-old or targeted break) then a fresh green and verdict if needed; one-acceptance-seat-carries (R-SEAT, task-mxhtn624) check red source and verdict fresh; agent-submission/agent-patch (R-AUTH/R-WRITE proven) need no action; do not edit"
    done: false
  - text: "report SHORT ≤30 lines: verdict recorded per requirement/case/runId (yes + quote the tool reply summary), anything refused with exact code; final case library counts (verified/stale), `case_list(stale)` result, `lint-case-surfaces` exit 0; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; no product code edits"
    done: false
boardId: task-mxpxyl25-tk5d7o
chore: true
choreReason: "Proof pass refused verdict_required: the fresh green runs have no per-requirement tester verdict (verdicts[] still name old runIds); the acceptance seat must record case_verify on each fresh green run so proofRuns can be accepted."
nonScope: ["no product code edits", "no change to case requirement text / runCommand / checks", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-SCOPEBUDGET]
role: TESTER
scope: ["case library verdicts (case_verify) on fresh green runs + task-wait/carries red check"]
---

Proof pack: record the per-requirement tester verdict (case_verify) on each fresh green run of the verified cases (table in acceptance), and fix task-wait/carries red source if needed; report per-requirement verdict outcome and refusals; keep case library verified/stale counts and lint-case-surfaces green. Short report.
