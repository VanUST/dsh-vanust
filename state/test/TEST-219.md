---
id: TEST-219
kind: test
title: "R-3 одним прогоном: бриф целиком, локальная правка без консультации, блок ревьюера с базовой версией"
status: verified
revision: 6
createdAt: 2026-12-06T11:06:19.729Z
updatedAt: 2026-12-06T14:23:21.127Z
authorRole: tester
caseId: r-3-odnim-progonom-brif-tselikom-lokalnaya-pravka-bez-konsul
command: "node docs/cases/drivers/t-accept-r3-brief-review.mjs"
evidenceRefs: [mxbqkxv4-ye3ys-1:green:pass, mxbql3ex-c297r-1:red:fail, mxbql7sm-xxgbu-1:green:pass, mxbt5w7u-g9yfh-1:green:pass, mxbxlrv7-39f4h-1:green:pass]
frozenHash: 1cefc2d228e0a22d54205826aa95998b4c20f94962163253bf4bebf16000a4da
reqId: REQ-348
testPath: docs/cases/drivers/t-accept-r3-brief-review.mjs
---

R-3: бриф доходит до исполнителя с ключевой ссылкой и критериями, локальная правка не требует консультации архитектора, а решение с чужим requirementIds отклоняется; блок ревьюера называет базовую версию и изменённые пути. Один прогон покрывает R3-AC-1, R3-AC-2, R3-AC-3.
