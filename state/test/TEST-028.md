---
id: TEST-028
kind: test
title: "Задача уходит на приёмку только после объявленного завершения работника, ручная остановка уведомляет корень"
status: verified
revision: 10
createdAt: 2026-12-15T13:10:41.266Z
updatedAt: 2026-12-16T09:38:56.541Z
authorRole: tester
caseId: zadacha-ukhodit-na-priemku-tolko-posle-obyavlennogo-zavershe
command: "node --test tests/cases/requirements-batch.test.mjs"
evidenceRefs: [mxopzugu-9f3c9-1:green:pass, mxoq0q4x-pliaq-1:red:fail, mxoq1fpz-00iff-1:green:pass, mxpwk1f7-xvgmi-1:green:pass, mxpxe9hf-jv35o-1:red:fail, mxpxhjrf-relse-1:green:pass, mxpxp8kk-ic888-1:red:fail, mxpxuk08-dltz5-1:green:pass]
frozenHash: 74240f6229b469870f37b53ea4d7c2621c3ab0e5c1601b6ecfd780f8c88afb29
reqId: R-LIFECYCLE
testPath: tests/cases/requirements-batch.test.mjs
---

Задача становится review только когда работник объявил завершение и вернул сообщение; прерванная, упавшая или потерянная при перезапуске задача остаётся в работе; при ручной остановке корневая сессия получает уведомление (R-LIFECYCLE).
