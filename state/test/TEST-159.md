---
id: TEST-159
kind: test
title: "Один прогон панели покрывает критерии P-1, P-2, P-3 (AC-1..AC-3)"
status: verified
revision: 7
createdAt: 2026-12-03T18:24:13.612Z
updatedAt: 2026-12-03T18:34:29.828Z
authorRole: tester
caseId: odin-progon-paneli-pokryvaet-kriterii-p-1-p-2-p-3-ac-1-ac-3
command: "node docs/cases/drivers/t-live-panel-p-proof.mjs"
evidenceRefs: [mx7vwoj8-pbvs6-1:red:fail, mx7vy37u-pt89z-1:green:fail, mx7vy8ip-tv8ua-1:green:pass, mx7w4mne-sot2e-1:red:fail, mx7w7gqw-e277z-1:green:pass]
frozenHash: 28cb75d2e7dbb0f8f700c8ebecd487decca25af51ae084d433fcf9231d30f63e
reqId: REQ-326
testPath: docs/cases/drivers/t-live-panel-p-proof.mjs
---

Требования панели P-1, P-2, P-3 (P-1: статус, вес, происхождение, критерии, доказательство, правка; P-2: долг с причиной и сроком, план по группам; P-3: расхождение строкой) доказываются ОДНИМ допустимым прогоном, чей coveredCriterionIds содержит все их действующие критерии AC-1..AC-3; кейс связан с закрываемой задачей P-PROOF.
