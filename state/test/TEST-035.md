---
id: TEST-035
kind: test
title: "Изменение поверхности до закрытия отказывает evidence_drift"
status: verified
revision: 3
createdAt: 2026-12-03T19:38:53.636Z
updatedAt: 2026-12-03T19:39:06.611Z
authorRole: tester
caseId: izmenenie-poverkhnosti-do-zakrytiya-otkazyvaet-evidence-drif
command: "node docs/cases/drivers/t-live-b10.mjs"
evidenceRefs: [mx7yk9mr-92dvq-1:red:fail, mx7ykc6b-260tz-1:green:pass]
frozenHash: 9c31e19002cef1547d7dd03a0542540859f66f7fec39ce61247cb3e504a6e6ae
reqId: W-3
testPath: docs/cases/drivers/t-live-b10.mjs
---

B10 AC-2: изменение поверхности между прогоном и закрытием делает доказательство недопустимым (evidence_drift), ничего не пишется.
