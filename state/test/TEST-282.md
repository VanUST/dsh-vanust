---
id: TEST-282
kind: test
title: "gpt-6.3-astra: окно 1M и компакция на 0.4, остальные Codex на 0.8, 18 политик в десяти tool-пресетах"
status: verified
revision: 10
createdAt: 2026-12-16T10:49:58.958Z
updatedAt: 2026-12-24T10:56:30.842Z
authorRole: tester
caseId: vse-presety-kompaktyatsya-odinakovo-porog-0-8-u-openai-codex
command: "node scripts/context-bounds-proof.mjs"
evidenceRefs: [mxq0ec7s-zt986-1:red:fail, mxq0ewiq-rgr2h-1:green:pass, my1g1ego-3rnna-1:red:fail, my1g21hz-fsawx-1:green:pass, my1g3xmp-dizh7-1:red:fail, my1g4lg1-ucrym-1:green:pass]
frozenHash: 1844a8d3008ae100c8f8b9fe0f76aea36f9f95a2e1efbb1aaae0b65b3b194032
reqId: R-COMPACT-ASTRA
testPath: scripts/context-bounds-proof.mjs
---

Маршрут openai-codex/gpt-6.3-astra работает с контекстным окном 1 000 000 токенов и сжимает контекст при thresholdRatio 0.4 на всех пресетах: порог 400 000 токенов. Остальные модели openai-codex компактятся при 0.8. Десять tool-пресетов несут одинаковый набор из 18 политик; у preset-architect нет собственного исключения. Критерии R-COMPACT-ASTRA AC-1 и AC-2.
