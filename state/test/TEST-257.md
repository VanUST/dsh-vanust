---
id: TEST-257
kind: test
title: "Требование с одиннадцатью задачами не принимает новую задачу"
status: verified
revision: 4
createdAt: 2026-12-09T13:22:24.141Z
updatedAt: 2026-12-09T13:23:10.351Z
authorRole: backend
caseId: trebovanie-s-odinnadtsatyu-zadachami-ne-prinimaet-novuyu-zad
command: "node --test plugins/analysis/test/requirement-task-limit.test.mjs"
evidenceRefs: [mxg5rs8w-lgae6-1:red:fail, mxg5rxoe-wd1wk-1:green:pass]
frozenHash: 2df0faa841a9412f0e3183f7324641275b022de1fe5cfd95b9494edf486ad3c3
reqId: REQ-373
testPath: plugins/analysis/test/requirement-task-limit.test.mjs
---

OV-5 (REQ-373): проверка делегирования не даёт привязать новую задачу к требованию, на котором висит больше десяти задач; отказ называет код, требование, счёт и выходы, на десяти задачах привязка проходит, разрешение владельца снимает отказ.
