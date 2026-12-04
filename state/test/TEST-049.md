---
id: TEST-049
kind: test
title: "Поломка ловится упавшим кейсом, зелёный её не поймал"
status: verified
revision: 3
createdAt: 2026-12-03T20:05:42.050Z
updatedAt: 2026-12-03T20:05:50.500Z
authorRole: tester
caseId: polomka-lovitsya-upavshim-keysom-zelenyy-ee-ne-poymal
command: "node docs/cases/drivers/t-live-e4.mjs"
evidenceRefs: [mx7zinem-fk0u2-1:red:fail, mx7zippy-wyi9p-1:green:pass]
frozenHash: db128f4427defcbf83db43c00c5a4405d9c4ab0833d2fd06024fbbf7a74db589
reqId: REQ-014
testPath: docs/cases/drivers/t-live-e4.mjs
---

E4 AC-1: кейс, оставшийся зелёным на внесённой поломке, помечается «не поймал»; упавший — «поймал».
