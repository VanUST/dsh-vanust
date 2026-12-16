---
id: TEST-046
kind: test
title: "Предложение отказа у одного владельца: доска читает предложение библиотеки кейсов"
status: verified
revision: 3
createdAt: 2026-12-16T10:49:25.439Z
updatedAt: 2026-12-16T10:50:40.704Z
authorRole: tester
caseId: predlozhenie-otkaza-u-odnogo-vladeltsa-doska-chitaet-predloz
command: "node tests/w2/refusal-prose.mjs"
evidenceRefs: [mxq0e99k-8q3ok-1:red:fail, mxq0eu8n-w2hw9-1:green:pass]
frozenHash: d85cf076eac69b54a49ffa3e27827a0f6c66d9b8f12d5b79d48985780fde9a03
reqId: R-PROSE
testPath: tests/w2/refusal-prose.mjs
---

У предложения отказа один владелец: доска читает предложение библиотеки кейсов, а не держит вторую копию; одинаковый код отказа даёт одинаковое предложение у инструмента и у доски. Критерий R-PROSE AC-1.
