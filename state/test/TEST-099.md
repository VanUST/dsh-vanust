---
id: TEST-099
kind: test
title: "R-H29: правило доказательства отличает поведенческий красный, связывает критерии с наблюдениями и возвращает planned"
status: verified
revision: 5
createdAt: 2026-12-23T10:04:33.302Z
updatedAt: 2026-12-23T10:25:57.998Z
authorRole: tester
caseId: r-h29-pravilo-dokazatelstva-otlichaet-povedencheskiy-krasnyy
command: "node docs/cases/h21-r29/check.mjs"
evidenceRefs: [mxzyuzdl-b5jrl-1:red:fail, mxzyv6dx-srx4o-1:green:fail, mxzz0dqt-7rz9s-1:green:pass, mxzzm0tk-ripz5-1:green:pass]
frozenHash: d07f146f9240827654f9a0392d716e7a9b992691bd14fda1b6294e7cd4055ee1
reqId: R-H29
testPath: docs/cases/h21-r29/check.mjs
---

R-H29 AC-1..AC-5: красный прогон падает на конкретном нарушении поведения, а не импорте/запуске/подготовке; каждый критерий приёмки связан с измеренным наблюдением на работающем продукте; видимое поведение интерфейса проверяется непрерывным сценарием с содержимым промежуточных состояний; недостаток доказательства возвращает требование в planned с сохранением истории и не объявляет реализацию ошибочной; проверка механизма на искусственных данных указывается отдельно от продуктового доказательства.
