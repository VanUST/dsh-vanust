---
id: TEST-070
kind: test
title: "L-1: запись говорит на языке владельца — human-слой и правила формулировок"
status: verified
revision: 3
createdAt: 2026-12-04T17:28:25.060Z
updatedAt: 2026-12-04T17:28:30.895Z
authorRole: tester
caseId: l-1-zapis-govorit-na-yazyke-vladeltsa-human-sloy-i-pravila-f
command: "node docs/cases/drivers/t-live-language.mjs"
evidenceRefs: [mx99c6gi-bvm5j-1:red:fail, mx99c8nj-zn30l-1:green:pass]
frozenHash: f58124fb6dd20abb1756b52f8b8a2f4998b427076730ae19b94e22c97540e96e
reqId: REQ-017
testPath: docs/cases/drivers/t-live-language.mjs
---

L-1 (REQ-017): запись проекта говорит на языке владельца — запись без human-формулировки и с термином не из глоссы отвергается линтом, человеческая формулировка видна первой в панели и в плане, внутреннее имя идёт после факта, отчёт ребёнка содержит human-секцию и шаблон enforce-ится.
