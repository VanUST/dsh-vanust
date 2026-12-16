---
id: TEST-053
kind: test
title: "Зарегистрированные документы пишет только документационный стол, заметки в notes доступны всем"
status: verified
revision: 8
createdAt: 2026-12-16T10:58:55.914Z
updatedAt: 2026-12-16T11:34:06.511Z
authorRole: tester
caseId: zaregistrirovannye-dokumenty-pishet-tolko-dokumentatsionnyy
command: "node --test tests/cases/debt-doc.test.mjs"
evidenceRefs: [mxq0qsmi-y710o-1:red:fail, mxq0qyjg-wme7s-1:green:pass, mxq0x22y-89unb-1:green:pass, mxq1nylx-qwksx-1:green:pass, mxq1ujts-pfaom-1:green:pass, mxq1yotd-ggz2r-1:green:pass]
frozenHash: bca44d710259a3a9e70a2d5471ff07e93ce729bdfa73eab2c3f85af1df806e49
reqId: R-DOC
testPath: tests/cases/debt-doc.test.mjs
---

Зарегистрированные документы пишет только документационный стол; карту дизайна пишет только владелец; каждый остальной стол пишет недоверенные заметки. Ни один стол, кроме документационного, не пишет зарегистрированный путь; документационный стол не пишет код продукта и карту дизайна; заметку в notes/ может писать любой стол. Критерии R-DOC AC-1..AC-3.
