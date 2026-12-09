---
id: TEST-199
kind: test
title: "Один прогон EX-2 покрывает оракул в брифе и отказ без цели"
status: verified
revision: 6
createdAt: 2026-12-03T20:37:51.688Z
updatedAt: 2026-12-09T11:18:15.884Z
authorRole: tester
caseId: odin-progon-ex-2-pokryvaet-orakul-v-brife-i-otkaz-bez-tseli
command: "node docs/cases/drivers/v1-run.mjs EX-2"
evidenceRefs: [mx80oapa-7ihks-1:red:fail, mx80ofs0-c148l-1:green:pass, mx8qu0nc-sgxws-1:green:pass, mx8qx3od-si3k3-1:green:pass, mxg109ya-f1ude-1:green:fail, mxg1bc4s-p28xe-1:green:pass]
frozenHash: 8d53bb60afabf87de7fd6ad0d6227369946a85fd4eb3a57beaecf7e80a37c9a5
reqId: EX-2
testPath: docs/cases/drivers/v1-run.mjs
---

EX-2: бриф задачи выдаёт исполняемый оракул до кода, и исполнитель не получает задачу без измеримой цели.
