---
id: TEST-019
kind: test
title: "Orchestrator and state-panel sources stay under 500 lines with public exports intact"
status: verified
revision: 9
createdAt: 2026-12-14T14:56:36.465Z
updatedAt: 2026-12-16T09:39:00.480Z
authorRole: tester
caseId: orchestrator-and-state-panel-sources-stay-under-500-lines-wi
command: "node --test tests/acceptance-nav-orchestrator-panel.test.mjs"
evidenceRefs: [mxnecsdf-jtjb8-1:red:fail, mxneddvs-gb81x-1:green:pass, mxpwjmtn-vr25c-1:green:pass, mxpxexbg-2k25j-1:red:fail, mxpxhnv2-8bg2m-1:green:pass, mxpxpbq5-ngcfi-1:red:fail, mxpxuo53-mm60e-1:green:pass]
frozenHash: c046bbe64af0a3837c99d2583022eff4fb57ba984aaa94f95f10b7f7c8784964
reqId: R-NAV2
testPath: tests/acceptance-nav-orchestrator-panel.test.mjs
---

Every source file of the orchestrator and of the state panel is at or under 500 lines and the orchestrator keeps its public exports (presetForRole, ROLE_PRESETS, apply, renderBrief, computeChangeClass, ROOT_POLICY, CHILD_POLICY) (R-NAV2 AC-1).
