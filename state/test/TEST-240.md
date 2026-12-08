---
id: TEST-240
kind: test
title: plan-angliyskaya-obolochka-tekst-zapisi-na-yazyke-zapisi
status: verified
revision: 9
createdAt: 2026-12-08T10:57:53.099Z
updatedAt: 2026-12-08T11:19:18.425Z
authorRole: tester
caseId: plan-angliyskaya-obolochka-tekst-zapisi-na-yazyke-zapisi
command: "node docs/cases/drivers/pv-inline-save-plan.mjs"
evidenceRefs: [mxel5f86-ud14p-1:red:fail, mxel5iz2-6jj58-1:green:pass, mxel69wc-iyh5e-1:green:pass, mxel6dqt-9xt92-1:red:fail, mxel6nx8-vosfs-1:red:fail, mxel6y5n-bteyz-1:green:pass, mxelka3w-mpzoy-1:green:pass, mxelwu79-ywrw0-1:green:pass]
frozenHash: e242f4169f82fcab7c29d2707818b9b353acc98633f038d513a20d215726ba70
reqId: REQ-357
testPath: docs/cases/drivers/pv-inline-save-plan.mjs
---

REQ-357 (R-3 panel-owner-view): правка текста, веса и критериев требования уходит одним запросом /analysis (один upsert, одна изменённая строка); подписи оболочки на английском, текст записи — на языке записи; план рисуется из state/views/plan.json. Кейс покрывает PX-AC-1 и PX-AC-3, но не PX-AC-2.
