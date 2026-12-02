---
id: TEST-142
kind: test
title: "Both brief renderers name the preset's required-output sections from the owner's table"
status: verified
revision: 11
createdAt: 2026-12-01T21:14:01.721Z
updatedAt: 2026-12-01T21:15:33.560Z
authorRole: tester
caseId: both-brief-renderers-name-the-preset-s-required-output-secti
command: "node docs/cases/drivers/required-output-acceptance.mjs"
evidenceRefs: [mx572tbc-bjvug-1:red:fail, mx572vfz-lm20s-1:red:fail, mx572xh5-jeixp-1:green:pass, mx5746by-2lu45-1:red:fail, mx5748b3-4vgpm-1:red:fail, mx574a0f-s276f-1:green:pass, mx574lv0-knd0a-1:red:fail, mx574nxf-fcwmu-1:green:pass]
frozenHash: 4aaeab213949a6d658d40c81d6422b41af9e4d022fdde2ee6335083ebf55cc6a
reqId: REQ-324
testPath: docs/cases/drivers/required-output-acceptance.mjs
---

The per-role required-output contract lives as data: for each of the 11 child presets, the delegate_task brief and the delegation_brief renderer name the artifact and the sections of that preset verbatim and in the order the owner's table gives, an unknown preset or role degrades to the general four-item form without throwing, and the common acceptance prose stays in CHILD_POLICY - it is not copied into the per-preset block or into the per-role map data (REQ-324 FR3).
