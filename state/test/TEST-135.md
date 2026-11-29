---
id: TEST-135
kind: test
title: "Закрытие задачи нельзя обойти командой состояния"
status: verified
revision: 3
createdAt: 2026-11-29T12:45:09.345Z
updatedAt: 2026-11-29T12:45:18.847Z
authorRole: backend
caseId: zakrytie-zadachi-nelzya-oboyti-komandoy-sostoyaniya
command: "node --test plugins/taskboard/test/state-status-gate.test.mjs"
evidenceRefs: [mx1u0o3q-59gh7-1:red:fail, mx1u0s2z-w4267-1:green:pass]
frozenHash: edd16f29822b8d1e1e35829ca0ca2a156ee8f3f0e01dda3c7eea95e3fc1dc822
reqId: REQ-225
testPath: plugins/taskboard/test/state-status-gate.test.mjs
---

REQ-225: закрытая задача опирается на измеренное поведение; переход задачи в done проходит только через проверки доски (review, результат, доказательство), и команда состояния не может закрыть задачу в обход.
