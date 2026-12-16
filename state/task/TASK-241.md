---
id: TASK-241
kind: task
title: "Acceptance wave, second sitting: cases for the gaps (R-UX AC-1/2/4, R-PLAN, R-LEAN, R-NAV/2/3)"
status: cancelled
revision: 6
createdAt: 2026-12-14T14:53:51.149Z
updatedAt: 2026-12-14T15:18:22.688Z
acceptance:
  - text: "close the coverage gaps named by the first acceptance batch, one case per behaviour with a red measured on the HEAD clone `/tmp/wave-accept-head` (or another disposable wrong-product copy) then a green on the working tree: R-UX AC-1/AC-2/AC-4 (panel opens with and without a projection, one draft form sends capability+acceptance and a refusal keeps the input, one selection for header/list/plan/cases, case card reads runs), R-PLAN (plan parser fills architecture/data/contracts/invariants and names"
    done: false
  - text: "each case names its primary reqId from the register as it reads in the record (`docs/analysis/harness-workflow.json`) — do not attach a case to a requirement whose text does not match the behaviour (the earlier batch flagged a drift for R-CLOSE and R-PROSE; if a case does not match an existing requirement's text, record it as the closest matching requirement and say so in the report)"
    done: false
  - text: "library consistent: `node scripts/lint-case-surfaces.mjs` exit 0; quote commands and exit codes; report SHORT: ≤25 lines listing case id → reqId/AC → red→green"
    done: false
boardId: task-mxne7naz-qom8hr
nonScope: ["no product code edits; no closing of tasks/requirements", "no restart, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-UX]
role: TESTER
scope: [docs/cases/, tests/, plugins/project-state-panel/test/]
---

Acceptance wave, second sitting: close the coverage gaps the first batch named. Write and measure automated cases (red on the HEAD clone /tmp/wave-accept-head or another disposable wrong-product copy, then green on /home/iustimov/dsh-kit) for: R-UX AC-1/AC-2/AC-4 (panel opens with and without a projection; one draft form sends capability+acceptance and a refusal keeps the input; one selection across header/list/plan/cases; case card reads runs) using the panel bench/drivers; R-PLAN (the parser fills architecture/data/contracts/invariants and names absent fields — scripts/plan-parse-proof.mjs is the driver); R-LEAN (the gates are live and behavioural); R-NAV/R-NAV2/R-NAV3 (the extraction result: every shipped source ≤500 lines and public exports preserved — red on HEAD where the monoliths exceed 500). Bind each case's primary reqId only to a requirement whose text in docs/analysis/harness-workflow.json matches the behaviour; say so if none matches. Keep the library consistent (lint-case-surfaces). Short report with the case→REQ/AC map and the red/green run ids.
