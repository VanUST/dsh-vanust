---
id: TEST-260
kind: test
title: "Статичное окно состояний панели — AC-1"
status: verified
revision: 5
createdAt: 2026-12-09T13:37:58.073Z
updatedAt: 2026-12-09T13:43:05.406Z
authorRole: tester
caseId: statichnoe-okno-sostoyaniy-paneli-ac-1
command: "node docs/cases/drivers/pv-static-status-window.mjs"
evidenceRefs: [mxg6dyb3-42y85-1:red:fail, mxg6f4ao-juez7-1:green:pass, mxg6h6fi-yjb8f-1:red:fail]
frozenHash: ae52efe84259904caa748ce283a040cc9d90155fbc2826cd56975e441e58053b
reqId: OV-2
testPath: docs/cases/drivers/pv-static-status-window.mjs
---

Окно состояний статично, пока владелец в нём работает: обновление только по Refresh или при открытии, строка меняется на месте.
