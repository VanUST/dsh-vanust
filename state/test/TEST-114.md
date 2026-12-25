---
id: TEST-114
kind: test
title: "R-BUG-3: доказательство принадлежит своему требованию, класс по changed∩scope, перепривязка сохраняет измеренный прогон"
status: verified
revision: 9
createdAt: 2026-12-23T14:19:33.857Z
updatedAt: 2026-12-23T14:25:04.114Z
authorRole: tester
caseId: r-bug-3-dokazatelstvo-prinadlezhit-svoemu-trebovaniyu-klass
command: "node docs/cases/h28-b2/check.mjs"
evidenceRefs: [my07yl1d-vzoh4-1:red:fail, my07ympj-a524e-1:green:pass, my081a2n-0hfxk-1:red:fail, my081c2w-88jor-1:green:fail, my085fzn-gha8o-1:red:fail, my085i28-2lvg8-1:green:pass]
frozenHash: 291f6dd149993858d2fc7130039f69aeaa484b2a55a7b6cd205dda91297d02db
reqId: R-BUG-3
testPath: docs/cases/h28-b2/check.mjs
---

R-BUG-3 AC-1..AC-3: прогон покрывает только названное требование (requirementId#AC-n, fallback case.reqId), класс задачи считается по changed∩scope, отложенное/проверочная задача закрываются без лишнего гейта, перепривязка к измеренной задаче сохраняет verified.
