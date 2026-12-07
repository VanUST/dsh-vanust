---
id: TEST-232
kind: test
title: "Три действия владельца собирают по одной команде и показывают историю записи"
status: verified
revision: 3
createdAt: 2026-12-06T19:53:11.136Z
updatedAt: 2026-12-06T19:53:47.995Z
authorRole: tester
caseId: tri-deystviya-vladeltsa-sobirayut-po-odnoy-komande-i-pokazyv
command: "node docs/cases/drivers/pv-requirement-actions.mjs"
evidenceRefs: [mxc9elw7-d8ovs-1:red:fail, mxc9es1y-jek8p-1:green:pass]
frozenHash: 57c2fd02fdaba2f0f55ae825ef572f1e535699a82e0dcb089efe1fcff4e16d08
reqId: REQ-359
testPath: docs/cases/drivers/pv-requirement-actions.mjs
---

REQ-359 (R-5 panel-owner-view): «Добавить требование» собирает один запрос intake draft с цитатой владельца, «Начать работу» собирает один /taskboard create со ссылкой на требование и ревизией записи, «История записи» показывает record.history, а подтверждение без проверяемого основания получает отказ.
