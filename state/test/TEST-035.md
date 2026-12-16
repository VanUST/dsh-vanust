---
id: TEST-035
kind: test
title: "Бюджет области измеряется при закрытии, превышение уходит на экономическое ревью без блокировки"
status: verified
revision: 10
createdAt: 2026-12-15T15:56:26.481Z
updatedAt: 2026-12-16T09:39:18.721Z
authorRole: tester
caseId: byudzhet-oblasti-izmeryaetsya-pri-zakrytii-prevyshenie-ukhod
command: "node --test tests/cases/scope-budget.test.mjs"
evidenceRefs: [mxovwrl0-acz9v-1:green:pass, mxovwund-0dkbv-1:red:fail, mxovx05v-wx5ol-1:green:pass, mxpwibdi-0mc6v-1:green:pass, mxpxfiw5-u84ye-1:red:fail, mxpxi2xj-5sjl5-1:green:pass, mxpxps8n-xxmbv-1:red:fail, mxpxv1ta-ya4df-1:green:pass]
frozenHash: 1d5a158676dfbd5c3ffa4948b4ab01931f22d2ad40f8443a87d4b20dedd026be
reqId: R-SCOPEBUDGET
testPath: tests/cases/scope-budget.test.mjs
---

Бюджет области в брифе: ожидаемые файлы и объём работы называются до старта, замеряются при закрытии, превышение уходит на ревью (R-SCOPEBUDGET, половина taskboard).
