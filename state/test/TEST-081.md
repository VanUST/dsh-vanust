---
id: TEST-081
kind: test
title: "Фолбэк Qwen↔Astra сохраняет сессию, переключение и видимую причину"
status: verified
revision: 12
createdAt: 2026-12-21T15:20:31.843Z
updatedAt: 2026-12-21T15:57:24.752Z
authorRole: tester
caseId: folbek-qwen-astra-sokhranyaet-sessiyu-pereklyuchenie-i-vidim
command: "node docs/cases/h04-qwen/r50-qwen-astra.mjs"
evidenceRefs: [mxxf9avp-b0zzu-1:red:fail, mxxf9fa5-gmr2x-1:red:fail, mxxf9if3-4fvxo-1:green:pass, mxxfam5y-9o2um-1:red:fail, mxxfaq5c-6z8qz-1:green:pass, mxxfwcxb-qv3g1-1:green:pass, mxxg1b8e-j34y6-1:red:fail, mxxg1esg-6pl09-1:green:pass, mxxgcbmc-lrghp-1:green:pass, mxxgkk3r-lvr4u-1:green:pass]
frozenHash: 1a58c7b5fdb09b01119bed487d348b1c1857c2f61e1ad2c6899c74b1f6e58265
reqId: R-H50
testPath: docs/cases/h04-qwen/r50-qwen-astra.mjs
---

R-H50 (H04, ARCH-H-22): при недоступности Astra архитектор идёт на qwen4-max high, при недоступности Qwen — на Astra xhigh; смена модели архитектора сохраняет ту же сессию и меняет модель сессии и архитектора; переключение оркестратор/архитектор продолжает работать; недоступность модели не выдаётся за успех, выбранная модель и причина смены видны владельцу.
