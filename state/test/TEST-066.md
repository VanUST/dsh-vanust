---
id: TEST-066
kind: test
title: "Архитектор без тихой подмены модели: xhigh, отказ чужого маршрута, занятость и две панели чата"
status: verified
revision: 9
createdAt: 2026-12-18T16:41:43.631Z
updatedAt: 2026-12-23T10:52:30.192Z
authorRole: tester
caseId: arkhitektor-bez-tikhoy-podmeny-modeli-xhigh-otkaz-chuzhogo-m
command: "node docs/cases/h04-architect/route-panels.mjs"
evidenceRefs: [mxt7u7yj-ye0bq-1:red:fail, mxt7uetg-a52jn-1:green:pass, mxu6j4ci-cq61g-1:red:fail, mxu6jitn-bfu8b-1:green:pass, my00jlae-yzgjh-1:green:pass, my00k0dd-r82cl-1:red:fail, my00k5dm-tmj8y-1:green:pass]
frozenHash: ef301ba3a61f47acbc33b9a1c920f389b7993df1787294b207aa41160881f56b
reqId: R-H10
testPath: docs/cases/h04-architect/route-panels.mjs
---

Архитектор идёт только по маршруту openai-codex/gpt-6.3-astra xhigh, deepseek-flash не выбирается как fallback, чужой маршрут ребёнка отклонён architect_route_mismatch, занятый архитектор не переиспользуется и не заменяется без явного решения; в заголовке чата две переключаемые панели открывают родные ленты оркестратора и архитектора (R-H10, R-H09, R-H26, R-H03).
