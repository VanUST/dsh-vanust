---
id: TEST-297
kind: test
title: "H03: версия требования, измеренная сборка, решения и план, допуск зависимой работы"
status: verified
revision: 21
createdAt: 2026-12-18T13:24:01.549Z
updatedAt: 2026-12-22T15:21:33.166Z
authorRole: tester
caseId: h03-versiya-trebovaniya-izmerennaya-sborka-resheniya-i-plan
command: "node docs/cases/h03-consent/rules.mjs"
evidenceRefs: [mxt0s6fv-35xls-1:red:fail, mxt0sc0j-hx1l5-1:green:pass, mxt16wcj-cl1cf-1:green:pass, mxt1tacg-v0kg5-1:red:fail, mxt1tf9d-ngog2-1:green:pass, mxt2r3p8-52558-1:red:fail, mxt2r8kj-cm4wf-1:green:pass, mxt3hfs3-fqkl4-1:green:pass, mxt3v70g-61j52-1:red:fail, mxt3vc0p-fhhqh-1:green:pass, mxt406lf-1fu5z-1:red:fail, mxt40ba6-opjgj-1:green:pass, mxt4bdmn-xjd2j-1:red:fail, mxt4bio6-95fq4-1:green:pass, mxyuqaf8-3sx0u-1:green:pass]
frozenHash: 89ed69c25df2d1e198d685093df61e0ee3842a958ac4a9fa42e61ded1ed69fef
reqId: R-H06
testPath: docs/cases/h03-consent/rules.mjs
---

R-H06 AC-1/AC-2: приёмка конкретной версии владельцем, сборка и согласованный объём; R-H05 AC-1/AC-2: изменение решения/ревизии пункта и устаревшее согласие не пишут; R-H24 AC-1/AC-2: согласование архитектуры владельцем до зависимой работы. Новые правила H03: requirements[].version с 1 и рост при изменении; scope.version сверяется; buildHash = sha256 канонического {profileHash, plugins} из drift.running (in-sync, иначе отказ); decisionVersions и planRevisions сверяются; допуск зависимой работы только после approvals[] kind architecture approved by owner с совпадающим decisionId/хешем; expectedRev обязателен; documentHash сверяется; operationId повторяется безопасно. Покрывает AC-1/AC-2 задачи H03.
