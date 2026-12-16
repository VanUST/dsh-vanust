---
id: TEST-040
kind: test
title: "Условия исполнения живут в пункте плана: spec и spec.confirm убраны из записи анализа"
status: verified
revision: 6
createdAt: 2026-12-16T09:02:40.507Z
updatedAt: 2026-12-16T09:39:12.978Z
authorRole: tester
caseId: usloviya-ispolneniya-zhivut-v-punkte-plana-spec-i-spec-confi
command: "node --test tests/cases/planexec.test.mjs"
evidenceRefs: [mxosfq4p-akxnr-1:green:fail, mxoshlqo-r47re-1:red:fail, mxoshq32-kloao-1:green:pass, mxpwjxun-87y38-1:green:pass, mxpxfcdz-arzjy-1:red:fail, mxpxhzud-zadpz-1:green:pass, mxpxqxy2-ahj7j-1:red:fail, mxpxuxjt-rwvt3-1:green:pass]
frozenHash: 5da7f918c841af41f4ac24cb8219472e1658d2173a162f9aa7d45182e17abea6
reqId: R-PLANEXEC
testPath: tests/cases/planexec.test.mjs
---

Условия исполнения и связи принадлежат пункту плана; запись анализа хранит только требования и решения, и владелец не заполняет её внутренние поля вручную (R-PLANEXEC).
