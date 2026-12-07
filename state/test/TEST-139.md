---
id: TEST-139
kind: test
title: "A decision without a rejected alternative warns but stays ready"
status: verified
revision: 3
createdAt: 2026-11-29T16:54:24.213Z
updatedAt: 2026-11-29T16:54:29.807Z
authorRole: tester
caseId: a-decision-without-a-rejected-alternative-warns-but-stays-re
command: "node --test plugins/analysis/test/decision-form.test.mjs"
evidenceRefs: [mx22x6ka-37hma-1:red:fail, mx22x8gc-i969h-1:green:pass]
frozenHash: 3f8c5579b63432eb50afa3df16eb6b2d798498d3b92865e0027d4bebfe12afba
reqId: REQ-315
testPath: plugins/analysis/test/decision-form.test.mjs
---

REQ-315: требование и решение различаются по форме — требование проверяется, решение называет отвергнутую альтернативу; запись анализа предупреждает о решении без отвергнутой альтернативы, но не блокирует работу.
