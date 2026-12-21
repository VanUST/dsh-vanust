---
id: TEST-073
kind: test
title: "H08: статический Overview и слепая передача документов через copy-docs"
status: verified
revision: 3
createdAt: 2026-12-19T10:58:42.308Z
updatedAt: 2026-12-19T10:58:53.486Z
authorRole: tester
caseId: h08-staticheskiy-overview-i-slepaya-peredacha-dokumentov-che
command: "node docs/cases/h08-docs/overview-copy.mjs"
evidenceRefs: [mxub0uum-lx3h7-1:red:fail, mxub0xvv-t91a3-1:green:pass]
frozenHash: 123c3c70a596e15b0f2d2a1266b824cb71d3ec3f6af89e375134aa42debb1c12
reqId: R-H17
testPath: docs/cases/h08-docs/overview-copy.mjs
---

H08 AC-1: designmap overview строит четыре документа проекта в изолированный статический HTML (CSP default-src 'none', без script/network/storage, экранирование) и читаемую текстовую замену; copy-docs копирует разрешённые документы в designmap/out/handoff с объёмом, списком скопированных и пропущенных с причинами, маскирует секретные строки, исключает секретные пути, docs/analysis, docs/cases и выход за workspace, уважает явный selected/allowed; старые designmap/pages/*.excalidraw остаются нетронутыми; скопированный набор сам называет владельца правила, связи и способ проверки (R-H17, R-H18, R-H20).
