---
id: TEST-073
kind: test
title: "H08: статический Overview и слепая передача документов через copy-docs"
status: verified
revision: 13
createdAt: 2026-12-19T10:58:42.308Z
updatedAt: 2026-12-22T15:49:12.111Z
authorRole: tester
caseId: h08-staticheskiy-overview-i-slepaya-peredacha-dokumentov-che
command: "node docs/cases/h08-docs/overview-copy.mjs"
evidenceRefs: [mxub0uum-lx3h7-1:red:fail, mxub0xvv-t91a3-1:green:pass, mxyv4p4w-4suc8-1:green:fail, mxyvha9p-mef7w-1:green:pass, mxyvkh0w-488xc-1:red:fail, mxyvlv6k-pj691-1:green:pass, mxyvoe32-kqyor-1:red:fail, mxyvpudl-vsyc4-1:green:pass]
frozenHash: ec5166b70531a40ce394c1425852937b89be63e57701ab6a333edd530298777b
reqId: R-H17
testPath: docs/cases/h08-docs/overview-copy.mjs
---

H08 AC-1..AC-3: designmap overview строит зарегистрированные документы проекта в изолированный статический HTML и текстовую замену; copy-docs копирует разрешённые документы с объёмом, пропусками и причинами, маскирует секретные строки, исключает секретные пути, docs/analysis, docs/cases и выход за workspace; устаревшая запись реестра помечается stale; регистрация и копирование идут через команды интерфейса владельца, форма подставляет путь, даты и ответственного; старые designmap/pages/*.excalidraw не трогаются; скопированный набор называет владельца правила, связи и проверку (R-H17 AC-1/AC-2/AC-3, R-H18 AC-1/AC-2/AC-3).
