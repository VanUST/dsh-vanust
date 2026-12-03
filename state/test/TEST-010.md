---
id: TEST-010
kind: test
title: "Один прогон покрывает все четыре критерия B1 и подтверждает BR-1/BR-2"
status: verified
revision: 3
createdAt: 2026-12-02T19:29:24.075Z
updatedAt: 2026-12-02T19:29:46.232Z
authorRole: tester
caseId: odin-progon-pokryvaet-vse-chetyre-kriteriya-b1-i-podtverzhda
command: "node --test tests/b1/acceptance-batch.test.mjs"
evidenceRefs: [mx6isdjo-1t8nb-1:red:fail, mx6isgb4-8ybbl-1:green:pass]
frozenHash: efc3c80b15ef053a7a2a7aa394012f20764484bb7e726fbafc60d434cbcf76eb
reqId: REQ-001
testPath: tests/b1/acceptance-batch.test.mjs
---

Один допустимый зелёный прогон покрывает все действующие критерии BR-1 и BR-2 (AC-1..AC-4), чтобы закрытие B1 могло подтвердить требование по ARCH-EVIDENCE-1.
