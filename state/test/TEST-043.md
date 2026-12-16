---
id: TEST-043
kind: test
title: "Требование не закрыть без вердикта критика, а план закрывается одним проходом архитектора по свежим документам"
status: verified
revision: 4
createdAt: 2026-12-16T09:50:29.681Z
updatedAt: 2026-12-16T09:59:18.892Z
authorRole: tester
caseId: trebovanie-ne-zakryt-bez-verdikta-kritika-a-plan-zakryvaetsy
command: "node --test plugins/analysis/test/r-close.test.mjs"
evidenceRefs: [mxpy9rjx-9jniy-1:red:fail, mxpy9x8g-okajz-1:green:pass]
frozenHash: 8ae8adc284d83ac18cd1ab375e5b1341a13417c656edac55c5e270da7006a189
reqId: R-CLOSE
testPath: plugins/analysis/test/r-close.test.mjs
---

Требование закрывается на вердикте критика, называющем его; план завершается одним проходом архитектора по плану и реестру документации: завершение отклоняется, пока зарегистрированный документ устарел, и принимается после прохода. Критерии R-CLOSE AC-1 и AC-2 в одном прогоне.
