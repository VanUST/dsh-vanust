---
id: TEST-049
kind: test
title: "Собранный бандл сравнивается с пересборкой: расхождение даёт именованное замечание и exit 1"
status: verified
revision: 4
createdAt: 2026-12-16T10:50:08.876Z
updatedAt: 2026-12-16T10:58:04.192Z
authorRole: tester
caseId: sobrannyy-bandl-sravnivaetsya-s-peresborkoy-raskhozhdenie-da
command: "node scripts/check-portability.mjs"
evidenceRefs: [mxq0fd5d-pmrsf-1:red:fail, mxq0g02v-893bg-1:green:pass]
frozenHash: 41e01891c82a849da1c4cbcfd47ddaa4fa1ac47a44d38d959beff8a76cc6a227
reqId: R-PACK
testPath: scripts/check-portability.mjs
---

Собранный бандл — продукт сборки; когда пересборка отличается от собранных байт, проверка называет файл и падает. Критерий R-PACK AC-1.
