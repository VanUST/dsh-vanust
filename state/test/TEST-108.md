---
id: TEST-108
kind: test
title: "R-H25: подтверждение черновика не блокирует панель, повтор не дублирует запись, отказ показан у требования"
status: verified
revision: 10
createdAt: 2026-12-23T12:49:21.505Z
updatedAt: 2026-12-23T15:38:18.202Z
authorRole: tester
caseId: r-h25-podtverzhdenie-chernovika-ne-blokiruet-panel-povtor-ne
command: "node docs/cases/h25-panel/r25.mjs"
evidenceRefs: [my04qgp5-oixw4-1:green:pass, my0adic2-cgg22-1:green:fail, my0am9j1-s3rg5-1:green:pass, my0amypd-wjcb5-1:green:pass, my0aqojo-ttioi-1:red:fail, my0ara9c-lbnyl-1:green:pass]
frozenHash: 3dd8916330762b5fbebb4e1c38e4f9930a3dee5490909c28278253b9c5115e6a
reqId: R-H25
testPath: docs/cases/h25-panel/r25.mjs
---

R-H25 AC-1: при задержке ответа на подтверждение 3 секунды владелец открывает другое требование и меняет фильтр без перезагрузки, после ответа выбор сохраняется. AC-2: повторное нажатие по той же строке не дублирует запись; при отказе причина показана у исходного требования, оно не отмечено подтверждённым.
