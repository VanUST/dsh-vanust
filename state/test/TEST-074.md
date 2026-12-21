---
id: TEST-074
kind: test
title: "H07: живой сценарий панели — промежуточные состояния, Owner status, план/события, документы и доступность"
status: verified
revision: 3
createdAt: 2026-12-21T12:45:12.626Z
updatedAt: 2026-12-21T12:45:43.236Z
authorRole: tester
caseId: h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne
command: "node docs/cases/h07-panel/live.mjs"
evidenceRefs: [mxx9piry-ysam0-1:red:fail, mxx9prkq-n2cnr-1:green:pass]
frozenHash: 75cdd2b36612669dbcd3c3a258a180acaff35911a15582af2a71f87870e22c02
reqId: R-H27
testPath: docs/cases/h07-panel/live.mjs
---

H07 AC-1: на работающем :3080 непрерывный сценарий проверяет содержимое промежуточных состояний панели: открытие, Plan order и отдельные Actual events, девять ответов Owner status с явными «Not measured/No forecast/Not recorded» и доказательствами по запросу, Requirements с фильтрами/сортировкой/действиями и счётчиками, Documents с живым реестром и упрощённой регистрацией, возврат; axe по панели, порядок фокуса и узкий экран без переполнения (R-H27, R-H30, H07).
