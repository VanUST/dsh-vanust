---
id: TEST-115
kind: test
title: "R-BUG-4: журнал доски сходится, reconcile сохраняет результат ребёнка, прерванный wait возвращает сохранённое"
status: verified
revision: 3
createdAt: 2026-12-23T14:31:16.853Z
updatedAt: 2026-12-23T14:31:25.690Z
authorRole: tester
caseId: r-bug-4-zhurnal-doski-skhoditsya-reconcile-sokhranyaet-rezul
command: "node docs/cases/h29-b3/check.mjs"
evidenceRefs: [my08dn5u-a6ygt-1:red:fail, my08dopi-y3zhh-1:green:pass]
frozenHash: b075e63099478cfe36ccc2294f19778d6bf908f2f74e6df934f0574087e89efb
reqId: R-BUG-4
testPath: docs/cases/h29-b3/check.mjs
---

R-BUG-4 AC-1/AC-2: каждая запись строки доски журналируется, отказ операции не оставляет строку без записи, последующее закрытие не даёт TASK_JOURNAL_MISMATCH; reconcile сохраняет результат ребёнка при blocked; task_wait возвращает последнее сохранённое состояние при исчезновении результата и прерывании.
