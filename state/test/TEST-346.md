---
id: TEST-346
kind: test
title: "R-H64: архитектор по умолчанию Astra 6.3 xhigh, фолбэк qwen4-max high в рабочем и установленном профиле"
status: verified
revision: 3
createdAt: 2026-12-23T13:55:33.972Z
updatedAt: 2026-12-23T13:55:48.337Z
authorRole: tester
caseId: r-h64-arkhitektor-po-umolchaniyu-astra-6-3-xhigh-folbek-qwen
command: "node docs/cases/h26-r64/check.mjs"
evidenceRefs: [my073tuc-msndm-1:red:fail, my073vm8-h271w-1:green:pass]
frozenHash: fdced34a2d36840bbac13f154f092fff7232f85936eca163c76b79d0cd3c7a36
reqId: R-H64
testPath: docs/cases/h26-r64/check.mjs
---

R-H64 AC-1/AC-2/AC-3: маршрут архитектора по умолчанию openai-codex/gpt-6.3-astra xhigh; при недоступности — qwen-plus/qwen4-max high; значение действует в рабочем и установленном профиле и видно владельцу.
