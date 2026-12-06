---
id: TEST-215
kind: test
title: "Реестр документов зелёный и по-прежнему ловит пропавшую зависимость"
status: verified
revision: 7
createdAt: 2026-12-06T10:51:59.236Z
updatedAt: 2026-12-06T14:23:13.496Z
authorRole: tester
caseId: reestr-dokumentov-zelenyy-i-po-prezhnemu-lovit-propavshuyu-z
command: "node docs/cases/drivers/t-accept-docs.mjs"
evidenceRefs: [mxbq244j-75jh2-1:green:pass, mxbq2ndh-6a7he-1:red:fail, mxbq2rsf-6r163-1:green:pass, mxbqdenj-xnb3y-1:green:pass, mxbt5smn-0mg7p-1:green:pass, mxbxln2a-n00m1-1:green:pass]
frozenHash: 3994bdeae7b2fada4c4acbc6ab6fd602b7fe2890f76d619034f7ae50cdc826c3
reqId: REQ-350
testPath: docs/cases/drivers/t-accept-docs.mjs
---

R-5/R5-AC-3: проверка документации не сообщает прежнюю ошибку реестра и по-прежнему замечает действительно пропавшую зависимость.
