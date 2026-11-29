---
id: TEST-136
kind: test
title: "Виды состояния появляются при инициализации сервиса"
status: verified
revision: 3
createdAt: 2026-11-29T12:47:56.076Z
updatedAt: 2026-11-29T12:48:05.639Z
authorRole: backend
caseId: vidy-sostoyaniya-poyavlyayutsya-pri-initsializatsii-servisa
command: "node --test plugins/project-state/test/views-autoregen.test.mjs"
evidenceRefs: [mx1u48ts-8ka0k-1:red:fail, mx1u4cut-d2l2r-1:green:pass]
frozenHash: fcb58a949424dd1059bff60d9505941401c464c337375cd20f100652164f1076
reqId: REQ-078
testPath: plugins/project-state/test/views-autoregen.test.mjs
---

REQ-078: проекции views/ детерминированны и появляются сами: создание сервиса состояния без видов выполняет ту же перегенерацию, что команда, а повторная инициализация на свежих видах ничего не пишет.
