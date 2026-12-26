---
id: TEST-294
kind: test
title: "H02: старое чтение без записи, отклонённый не оживает, пропущенное поле не очищает"
status: verified
revision: 5
createdAt: 2026-12-16T14:55:52.962Z
updatedAt: 2026-12-16T15:12:35.884Z
authorRole: tester
caseId: h02-staroe-chtenie-bez-zapisi-otklonennyy-ne-ozhivaet-propus
command: "node docs/cases/h02-model/compat.mjs"
evidenceRefs: [mxq9h1ec-s69pf-1:red:fail, mxq9hc2g-slxml-1:green:pass, mxq9rkf1-rr93q-1:green:pass]
frozenHash: 69902ebf207966c33a5202b4b760b7dec775088db27c17f8b82d78d8ebfdd0c6
reqId: R-H24
testPath: docs/cases/h02-model/compat.mjs
---

R-H24 AC-1/AC-2: предложение не выдаётся за реализованное/согласованное, действующее описание меняется вместе с реализацией; правила совместимого перехода H02. R-H02 AC-1/AC-2: старый формат читается без записи, отсутствие пункта не удаляет, отклонённый не оживает, статус без поля не одобряет, предварительный перенос до подтверждения владельца ничего не пишет. Покрывает критерий задачи H02 AC-3.
