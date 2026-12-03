---
id: TEST-011
kind: test
title: "Один прогон покрывает NFR-4: потеря C1, перезапуск и два писателя"
status: verified
revision: 3
createdAt: 2026-12-02T19:33:15.154Z
updatedAt: 2026-12-02T19:33:30.607Z
authorRole: tester
caseId: odin-progon-pokryvaet-nfr-4-poterya-c1-perezapusk-i-dva-pisa
command: "node --test tests/b4/nfr4-batch.test.mjs"
evidenceRefs: [mx6ix0lm-opwe7-1:red:fail, mx6ix512-s3e36-1:green:pass]
frozenHash: 7390eafc6e7f83e92b5392ea14a390dcaf1280f5c3be3f8ea5d0233cbaaa21cd
reqId: REQ-004
testPath: tests/b4/nfr4-batch.test.mjs
---

Один прогон покрывает NFR-4: обрыв процесса не теряет подтверждённую строку (сценарий C1), перезапуск восстанавливает открытые и не восстанавливает закрытые, одновременные писатели не теряют подтверждённую строку.
