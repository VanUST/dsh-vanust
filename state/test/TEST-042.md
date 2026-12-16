---
id: TEST-042
kind: test
title: "Завершение плана отклоняется при устаревшем документе и принимается после одного прохода архитектора"
status: verified
revision: 6
createdAt: 2026-12-16T09:47:40.968Z
updatedAt: 2026-12-16T09:48:06.578Z
authorRole: tester
caseId: zavershenie-plana-otklonyaetsya-pri-ustarevshem-dokumente-i
command: "node --test plugins/analysis/test/r-close.test.mjs"
evidenceRefs: [mxpy605m-j9xaw-1:red:fail, mxpy64fh-0s7xt-1:green:fail, mxpy6beb-926zu-1:red:fail, mxpy6dg0-s4lq9-1:green:pass]
frozenHash: 8ae8adc284d83ac18cd1ab375e5b1341a13417c656edac55c5e270da7006a189
reqId: R-CLOSE
testPath: plugins/analysis/test/r-close.test.mjs
---

Завершение плана отклоняется, пока зарегистрированный документ устарел, и принимается после одного прохода архитектора: вердикт архитектора с отпечатками свежего плана и реестра открывает завершение. Критерий R-CLOSE AC-2.
