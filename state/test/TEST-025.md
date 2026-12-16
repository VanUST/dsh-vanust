---
id: TEST-025
kind: test
title: "Plan completion refused on a stale registry and on a missing or stale architect verdict"
status: verified
revision: 13
createdAt: 2026-12-14T15:52:48.423Z
updatedAt: 2026-12-16T09:39:29.888Z
authorRole: tester
caseId: plan-completion-refused-on-a-stale-registry-and-on-a-missing
command: "node --test plugins/analysis/test/r-close.test.mjs"
evidenceRefs: [mxngbszv-4pgia-1:red:fail, mxngbxkn-vv7r2-1:green:pass, mxpwknbw-89t8g-1:green:pass, mxpwmum0-8k4mf-1:red:fail, mxpwnk19-qum1r-1:green:pass, mxpxfobu-vtu8l-1:red:fail, mxpxiasg-a3j4s-1:green:pass, mxpxpzlp-b7r5o-1:red:fail, mxpxvat6-2gc2v-1:green:pass]
frozenHash: 66524dee2b9e42e001c8d1f8d928253e3e975c2a493ee5b2dd2203a06eaca357
reqId: REQ-008
testPath: plugins/analysis/test/r-close.test.mjs
---

Plan completion is refused while a registered document is stale (the core calculation returns the path, reason and fix) and while the architect verdict is missing or stale (fingerprints disagree), and accepted once the registry is fresh (R-CLOSE AC-2).
