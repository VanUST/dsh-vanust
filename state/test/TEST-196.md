---
id: TEST-196
kind: test
title: "Новая внутренняя поверхность не входит в библиотеку, линт её видит"
status: verified
revision: 8
createdAt: 2026-12-03T20:26:00.789Z
updatedAt: 2026-12-09T11:22:24.244Z
authorRole: tester
caseId: novaya-vnutrennyaya-poverkhnost-ne-vkhodit-v-biblioteku-lint
command: "node docs/cases/drivers/t-live-w3.mjs"
evidenceRefs: [mx808ye0-gb9dl-1:red:fail, mx8091rg-v2hy4-1:green:pass, mxg11zw2-3wcsl-1:green:fail, mxg1czns-p9y3s-1:green:pass, mxg1fqzs-e5l0b-1:red:fail, mxg1go5r-952w3-1:green:pass]
frozenHash: 5371275ef68f956f46e2b1d1745ea2e2a98ffdee144918db340dd008a3795e7b
reqId: W-3
testPath: docs/cases/drivers/t-live-w3.mjs
---

W3 AC-3: новая внутренняя поверхность не может попасть в библиотеку (write path), и линт это видит; исторические 94 имени названы, но гейт от них не краснеет — это названное ограничение.
