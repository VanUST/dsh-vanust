---
id: TEST-230
kind: test
title: "Три поля требования сохраняются одним запросом, план рисуется из plan.json"
status: stale
revision: 10
createdAt: 2026-12-06T19:25:20.493Z
updatedAt: 2026-12-07T11:36:02.591Z
authorRole: tester
caseId: tri-polya-trebovaniya-sokhranyayutsya-odnim-zaprosom-plan-ri
command: "node docs/cases/drivers/pv-inline-save-plan.mjs"
evidenceRefs: [mxc8erpt-tlvr9-1:green:fail, mxc8f004-i849u-1:green:pass, mxc8kaql-b8fcn-1:red:fail, mxc8khqm-r8rwb-1:green:pass, mxd71xze-larxp-1:green:fail]
frozenHash: e242f4169f82fcab7c29d2707818b9b353acc98633f038d513a20d215726ba70
reqId: REQ-357
testPath: docs/cases/drivers/pv-inline-save-plan.mjs
---

REQ-357 (R-3 panel-owner-view): правка текста, веса и критериев требования уходит одним запросом /analysis (один upsert, одна изменённая строка), подписи панели на русском, а план рисуется из state/views/plan.json.
