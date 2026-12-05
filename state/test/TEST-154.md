---
id: TEST-154
kind: test
title: "Панель 0.1.78: фильтры, план по группам и расхождение измерены в браузере"
status: verified
revision: 8
createdAt: 2026-12-02T20:50:37.648Z
updatedAt: 2026-12-02T21:04:05.724Z
authorRole: tester
caseId: panel-0-1-78-filtry-plan-po-gruppam-i-raskhozhdenie-izmereny
command: "node docs/cases/drivers/t-live-panel-0178.mjs"
evidenceRefs: [mx6loj96-0i9yj-1:green:pass, mx6lvcmd-563ok-1:green:pass, mx6lyzyv-6subw-1:red:fail, mx6m1znr-nlpm6-1:red:fail, mx6m42lr-npgkc-1:green:pass]
frozenHash: acbe1f5c027d32e816947e956ae98cbf06e83f5d5cd3c2f0156536ae4f8d6036
reqId: REQ-326
testPath: docs/cases/drivers/t-live-panel-0178.mjs
---

Панель состояния показывает требования, карточку, долг, план и расхождение по записи анализа: статус словом, вес, происхождение, критерии с id и покрытием, доказательство объектом, четыре ответа, фильтры статуса и веса, правку с сохранением, долг со сроком, план по группам, расхождение строкой и пустое состояние.
