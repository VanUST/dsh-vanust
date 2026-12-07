---
id: TEST-216
kind: test
title: "Основание требования: три вида, предложение без одобрения и старая запись"
status: verified
revision: 8
createdAt: 2026-12-06T10:52:52.520Z
updatedAt: 2026-12-06T16:10:07.689Z
authorRole: tester
caseId: osnovanie-trebovaniya-tri-vida-predlozhenie-bez-odobreniya-i
command: "node docs/cases/drivers/t-accept-basis.mjs"
evidenceRefs: [mxbq3aaq-w3x76-1:green:fail, mxbq3ev8-2jg26-1:red:fail, mxbqc15c-fdb5c-1:green:pass, mxbt5bz6-duznp-1:green:pass, mxbxl8kp-q9cj8-1:green:pass, mxby6rh4-79l6e-1:green:pass, mxc1f4g7-u7n8t-1:green:pass]
frozenHash: 7fc0767d8505d3a195d165d056d70fce9306a12b5f295ea0779685f28bccefcb
reqId: REQ-346
testPath: docs/cases/drivers/t-accept-basis.mjs
---

R-1/R1-AC-1..3: основание требования из чата, из документа владельца и предложение агента различимы в записи; предложение без одобрения читается как предложенное и не подтверждается; старая запись без основания читается, а неизвестное авторство не становится известным при обновлении.
