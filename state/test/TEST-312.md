---
id: TEST-312
kind: test
title: "Правка только scope сохраняет human-слой, отказ объясняет идентификатор"
status: verified
revision: 5
createdAt: 2026-12-21T15:07:19.039Z
updatedAt: 2026-12-21T15:09:41.162Z
authorRole: tester
caseId: pravka-tolko-scope-sokhranyaet-human-sloy-otkaz-obyasnyaet-i
command: "node docs/cases/h13-reliability/r55-mechanical-scope-human.mjs"
evidenceRefs: [mxxesi48-r6drz-1:red:fail, mxxet2xw-pavrt-1:green:pass, mxxeurjq-g7lut-1:red:fail, mxxev6l6-krymf-1:green:pass]
frozenHash: 37ed5f837f7de3876906d963855ae3f7d611ddb0fc618084c180d20d7f2724bc
reqId: R-H55
testPath: docs/cases/h13-reliability/r55-mechanical-scope-human.mjs
---

R-H55 (REQ-111, ARCH-H-23): правка только scope сохраняет существующие human-поля; если перенос невозможен, отказ называет идентификатор и способ исправления; task_create с human не отклоняет слова-идентификаторы без объяснения.
