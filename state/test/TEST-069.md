---
id: TEST-069
kind: test
title: "Сценарий H05: промежуточные шаги и проверки, риск и независимость"
status: verified
revision: 11
createdAt: 2026-12-19T08:32:49.243Z
updatedAt: 2026-12-22T11:15:16.772Z
authorRole: tester
caseId: stsenariy-h05-promezhutochnye-shagi-i-proverki-risk-i-nezavi
command: "node docs/cases/h05-verification/scenario.mjs"
evidenceRefs: [mxu5tbl5-yj21j-1:red:fail, mxu5th68-wnbii-1:green:pass, mxu65n3i-ted8g-1:green:pass, mxu68x0j-eu8ga-1:red:fail, mxu69ml2-t2zus-1:green:pass, mxyjjfbs-td7x9-1:green:pass, mxylv12f-6jigc-1:red:fail, mxylv42h-s4zr0-1:green:pass, mxylxla6-6ap85-1:red:fail]
frozenHash: 36fa934663451f1a8ad57233852901278a86ce6c8a26617d0478fb5345a0fb9b
reqId: R-H27
testPath: docs/cases/h05-verification/scenario.mjs
---

Автоматизированный сценарный кейс приёмки требует не менее двух шагов с промежуточным состоянием и checks; неверное промежуточное состояние обнаруживается при верном конечном результате; снимков без checks недостаточно; локальная правка и изменение контракта получают разную проверку (R-H27, R-H12, R-H13).
