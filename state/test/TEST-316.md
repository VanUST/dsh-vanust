---
id: TEST-316
kind: test
title: "H08: живая проверка копирования документов, Overview и регистрации на кандидате :3081"
status: verified
revision: 9
createdAt: 2026-12-22T10:53:46.246Z
updatedAt: 2026-12-22T15:25:03.689Z
authorRole: tester
caseId: h08-zhivaya-proverka-kopirovaniya-dokumentov-overview-i-regi
command: "node docs/cases/h08/handoff-live.mjs"
evidenceRefs: [mxyl6g7r-4yonu-1:green:pass, mxylc2jp-g2gsq-1:red:fail, mxyld5kw-4mo4a-1:green:pass, mxyuaznm-2bh0c-1:green:fail, mxyuc06n-8dmi8-1:green:pass, mxyuqdn5-s4v66-1:green:fail, mxyuu048-1878c-1:green:pass]
frozenHash: e22227efdebe68f799ee5d359dc440304367f841273c3bedc2389d73f0221c3e
reqId: R-H39
testPath: docs/cases/h08/handoff-live.mjs
---

H08: на живом GUI панели Documents копирует разрешённые и выбранные документы в буфер обмена с объёмом, пропусками и скрытыми строками; секреты и выход за пределы проекта исключены; Overview открывается из панели в изолированном iframe с текстовой заменой при html=null; старые карты остаются данными; регистрация через панель не ломает /docs ядра (R-H39, R-H40).
