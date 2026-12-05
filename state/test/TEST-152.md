---
id: TEST-152
kind: test
title: "Живой старт несёт измеренный состав, проекция in-sync"
status: verified
revision: 7
createdAt: 2026-12-02T20:32:13.281Z
updatedAt: 2026-12-02T20:34:15.237Z
authorRole: tester
caseId: zhivoy-start-neset-izmerennyy-sostav-proektsiya-in-sync
command: "node docs/cases/drivers/t-live-b2.mjs"
evidenceRefs: [mx6l0uhu-sen6s-1:green:fail, mx6l19tg-clf7z-1:green:pass, mx6l2tb9-nn7e2-1:red:fail, mx6l3el0-k6x0u-1:green:pass]
frozenHash: 9d176f73a3ba74d6513ad1608ee8920d905d33b85b78247f99317579b7aa36a2
reqId: REQ-324
testPath: docs/cases/drivers/t-live-b2.mjs
---

Живой запуск сервера пишет событие start с отпечатком загруженного профиля и измеренным составом плагинов, а проекция показывает in-sync 0, а не unknown или behind.
