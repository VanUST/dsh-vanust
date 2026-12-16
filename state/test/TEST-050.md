---
id: TEST-050
kind: test
title: "Привязка наследует класс и требования задачи, legacyAttach не обходит класс"
status: verified
revision: 4
createdAt: 2026-12-16T10:52:07.496Z
updatedAt: 2026-12-16T10:58:05.305Z
authorRole: tester
caseId: privyazka-nasleduet-klass-i-trebovaniya-zadachi-legacyattach
command: "node --test plugins/orchestrator/test/attach-inherit.test.mjs"
evidenceRefs: [mxq0gulo-dja4n-1:red:fail, mxq0h1s3-btqi9-1:green:pass]
frozenHash: 259a0970d15606608cde837da4a0b4c7998c3c8f34fee2dc1f02fd81083145e8
reqId: R-ATTACHINHERIT
testPath: plugins/orchestrator/test/attach-inherit.test.mjs
---

Привязка (attach) наследует привязку строки задачи анализа: класс изменения и требования; явный более лёгкий класс отклоняется attach_class_refused. legacyAttach отклоняется legacy_attach_refused для строки с классом кроме L0/ops или непустыми требованиями; строка без класса и требований по-прежнему привязывается. Критерии R-ATTACHINHERIT AC-1..AC-3.
