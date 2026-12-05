---
id: TEST-163
kind: test
title: "the area owner resolves a product_shell_violation for one row with a reason"
status: verified
revision: 4
createdAt: 2026-12-03T18:40:47.226Z
updatedAt: 2026-12-03T18:40:56.768Z
authorRole: backend
caseId: the-area-owner-resolves-a-product-shell-violation-for-one-ro
command: "node --test plugins/taskboard/test/shell-resolution.test.mjs"
evidenceRefs: [mx7whgx2-3ijeo-1:red:fail, mx7whje2-f4hmo-1:green:pass]
frozenHash: 6caed592825fa1cf1696d241f9ecfcbe5ca64375aa70803575185eb58518498c
reqId: REQ-324
testPath: plugins/taskboard/test/shell-resolution.test.mjs
---

The owner of the changed area can resolve a product_shell_violation for one row with a non-empty reason; without the resolution the close still refuses, and the resolution never frees another row.
