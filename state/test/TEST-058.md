---
id: TEST-058
kind: test
title: "Один прогон W-3 покрывает отпечаток, красный прогон и поверхность"
status: verified
revision: 5
createdAt: 2026-12-03T20:37:51.174Z
updatedAt: 2026-12-04T10:28:24.051Z
authorRole: tester
caseId: odin-progon-w-3-pokryvaet-otpechatok-krasnyy-progon-i-poverk
command: "node docs/cases/drivers/v1-run.mjs W-3"
evidenceRefs: [mx80o9k8-m08gk-1:red:fail, mx80oeus-22e3v-1:green:pass, mx8qtzy2-mcdi5-1:green:pass, mx8qx40h-c9ekj-1:green:pass]
frozenHash: 3c1a02719f1caed0e889ae8e160d3bf0e694bfb7b31e62344faaca97c930186c
reqId: REQ-010
testPath: docs/cases/drivers/v1-run.mjs
---

W-3: доказательство привязано к измеренным байтам и работающей сборке, а красный живой прогон честно переводит требование в violated и сообщает владельцу; внутренняя поверхность кейса отклоняется.
