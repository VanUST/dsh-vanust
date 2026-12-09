---
id: TEST-192
kind: test
title: "Регистры контрактов меняются только своими операциями"
status: verified
revision: 4
createdAt: 2026-12-03T20:18:15.151Z
updatedAt: 2026-12-09T11:10:15.877Z
authorRole: tester
caseId: registry-kontraktov-menyayutsya-tolko-svoimi-operatsiyami
command: "node docs/cases/drivers/t-live-b19.mjs"
evidenceRefs: [mx7zyurn-r6k1j-1:red:fail, mx7zyzkr-cmmqi-1:green:pass, mxg1127f-cyhzo-1:green:pass]
frozenHash: 898a035652fc68136ea8cad959b43bd0c521d4ff94a2a56d76a2e2bc441c50be
reqId: W-2
testPath: docs/cases/drivers/t-live-b19.mjs
---

B19 AC-2: у контракта регистр behaviour меняется только операцией change (contract_register_change_required), implementation — только mode: invariant (contract_register_migration_required).
