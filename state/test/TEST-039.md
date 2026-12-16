---
id: TEST-039
kind: test
title: "Каждый модуль объявляет назначение четырьмя полями, проверка держит замороженный baseline"
status: verified
revision: 6
createdAt: 2026-12-16T09:02:05.424Z
updatedAt: 2026-12-16T09:38:43.289Z
authorRole: tester
caseId: kazhdyy-modul-obyavlyaet-naznachenie-chetyrmya-polyami-prove
command: "node --test tests/cases/inline.test.mjs"
evidenceRefs: [mxosfvko-saafh-1:green:fail, mxosho2v-agifq-1:red:fail, mxoshstk-bqq4o-1:green:pass, mxpwj6o0-gyu6i-1:green:pass, mxpxe44s-bl611-1:red:fail, mxpxgoo2-4tstu-1:green:pass, mxpxp0g8-kf8kj-1:red:fail, mxpxualv-upac4-1:green:pass]
frozenHash: 472f339705852843d40aca15842f0dba267b9b4b1bad40f36e8f98d7e47d349a
reqId: R-INLINE
testPath: tests/cases/inline.test.mjs
---

Every exported class and function states its purpose, inputs, outputs and keywords above it, and the outline surfaces the purpose without the body (R-INLINE).
