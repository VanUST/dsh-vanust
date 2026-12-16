---
id: TEST-036
kind: test
title: "Бриф называет бюджет области, экономическое ревью принимает закрытую задачу только при превышении"
status: verified
revision: 9
createdAt: 2026-12-15T16:06:34.395Z
updatedAt: 2026-12-16T09:39:16.470Z
authorRole: tester
caseId: brif-nazyvaet-byudzhet-oblasti-ekonomicheskoe-revyu-prinimae
command: "node --test tests/cases/scope-budget-brief.test.mjs"
evidenceRefs: [mxowapcd-amg5u-1:green:pass, mxowbomb-27zub-1:red:fail, mxowd50o-y8y3a-1:green:pass, mxpxfhri-uzjz6-1:red:fail, mxpxi20f-r7x9u-1:green:pass, mxpxpqz5-a6qzq-1:red:fail, mxpxv0hb-vh9fg-1:green:pass]
frozenHash: 4b35e27be323adda6031dfb191b333cedba0b701164fc993536825044be5e870
reqId: R-SCOPEBUDGET
testPath: tests/cases/scope-budget-brief.test.mjs
---

Бюджет области в брифе: ожидаемые файлы и объём работы называются до старта, замеряются при закрытии, превышение уходит на ревью (R-SCOPEBUDGET, половина orchestrator: бриф и экономическое ревью).
