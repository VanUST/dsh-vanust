---
id: TEST-066
kind: test
title: "C02: старая ссылка только при единственном совпадении, неразрешимые видны отдельно"
status: verified
revision: 3
createdAt: 2026-12-04T16:23:34.705Z
updatedAt: 2026-12-04T16:24:25.533Z
authorRole: tester
caseId: c02-staraya-ssylka-tolko-pri-edinstvennom-sovpadenii-nerazre
command: "node docs/cases/drivers/t-live-b11.mjs"
evidenceRefs: [mx970sns-6y7m3-1:red:fail, mx971rb2-09mq3-1:green:pass]
frozenHash: 13c601d68620cc006f13e66dd3cd417748d00331dd381321edab2b0c7ff07e95
reqId: REQ-015
testPath: docs/cases/drivers/t-live-b11.mjs
---

REQ-015-C02: старая прямая ссылка связывается только при единственном совпадении; кейсы без ссылки, с неизвестной и неоднозначной ссылкой видны отдельно и не засчитываются ни одному требованию; второе зеркало того же требования не создаёт неоднозначности.
