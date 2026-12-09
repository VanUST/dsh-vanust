---
id: TEST-200
kind: test
title: "Один прогон EX-3 покрывает разрыв, журнал и пере-делегирование"
status: verified
revision: 5
createdAt: 2026-12-03T20:37:51.885Z
updatedAt: 2026-12-09T11:09:41.740Z
authorRole: tester
caseId: odin-progon-ex-3-pokryvaet-razryv-zhurnal-i-pere-delegirovan
command: "node docs/cases/drivers/v1-run.mjs EX-3"
evidenceRefs: [mx80ob54-gtmdg-1:red:fail, mx80og4l-jtpbm-1:green:pass, mx8qu0v0-nz544-1:green:pass, mx8qx3t8-0u1px-1:green:pass, mxg10bno-pnflg-1:green:pass]
frozenHash: 6ec0b26c1ffe05d34e1216fc691f48ff9de677df0619c229cfbcc20d0daa8137
reqId: EX-3
testPath: docs/cases/drivers/v1-run.mjs
---

EX-3: неоднозначная задача останавливает исполнение и возвращает структурированный разрыв, а сигнал виден в журнале и метриках.
