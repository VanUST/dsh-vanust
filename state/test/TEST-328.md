---
id: TEST-328
kind: test
title: "H20: оркестратор записывает сверку предпосылок и возвращает несостоятельную архитектору"
status: verified
revision: 3
createdAt: 2026-12-22T16:53:35.100Z
updatedAt: 2026-12-22T16:59:35.449Z
authorRole: tester
caseId: h20-orkestrator-zapisyvaet-sverku-predposylok-i-vozvrashchae
command: "node docs/cases/h20-r42-r43/r42.mjs"
evidenceRefs: [mxyy17cq-bz987-1:red:fail, mxyy8cfv-yqrt5-1:green:pass]
frozenHash: 61b62bc6e95ff28897678eae7d931b347fe79736d25d096f0d98a0addd3e2a0b
reqId: R-H42
testPath: docs/cases/h20-r42-r43/r42.mjs
---

R-H42 AC-1/AC-2/AC-3: до выдачи группы задач записана сверка предпосылки по шести пунктам (место вызова, владелец правила, код, дефекты, конфликт границ или дублирование, цена следующего изменения); намеренно неверная предпосылка ловится до зависимой работы, исправленная допускается; несостоятельная предпосылка возвращается тому же архитектору, независимая и срочная работа продолжается, посторонние дефекты не чинятся и фиксируются отдельно.
