---
id: TEST-048
kind: test
title: "Все пресеты компактятся одинаково: порог 0.8, у openai-codex своя политика, исключений нет"
status: verified
revision: 4
createdAt: 2026-12-16T10:49:58.958Z
updatedAt: 2026-12-16T10:58:03.080Z
authorRole: tester
caseId: vse-presety-kompaktyatsya-odinakovo-porog-0-8-u-openai-codex
command: "node scripts/context-bounds-proof.mjs"
evidenceRefs: [mxq0ec7s-zt986-1:red:fail, mxq0ewiq-rgr2h-1:green:pass]
frozenHash: 63b8acc180c72ebf3fc2acd103ec76c21dd91a7f8149dc56e8efa695abaa8ff6
reqId: R-COMPACT
testPath: scripts/context-bounds-proof.mjs
---

Ни у одного пресета нет собственного отличного лимита компакции: одинаковый набор modelPolicies во всех пресетах, предел выбирается по паре провайдер/модель; все модели openai-codex компактятся при thresholdRatio 0.8 с одинаковым порогом на всех пресетах. Критерии R-COMPACT AC-1 и AC-2.
