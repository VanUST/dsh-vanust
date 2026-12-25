---
id: TEST-104
kind: test
title: "R-H43 AC-2: убранный из брифа раздел обнаруживается до реализации путём оркестратора"
status: verified
revision: 5
createdAt: 2026-12-23T10:42:42.963Z
updatedAt: 2026-12-23T10:48:48.824Z
authorRole: tester
caseId: r-h43-ac-2-ubrannyy-iz-brifa-razdel-obnaruzhivaetsya-do-real
command: "node docs/cases/h24-h10-gaps/r43.mjs"
evidenceRefs: [my008c3o-fsuwu-1:red:fail, my008j34-vav9n-1:green:fail, my00feo1-6tted-1:green:pass]
frozenHash: cddf785f5882966890247c8d8c8e21414b0eca8412cff62b38761118396bdfad
reqId: R-H43
testPath: docs/cases/h24-h10-gaps/r43.mjs
---

R-H43 AC-2: Убранный из брифа раздел при неизменном источнике обнаруживается до реализации, даже если перечисленные проверки прошли. Проверяется публичный контракт оркестратора до работы, а не только готовый auditPromise.
