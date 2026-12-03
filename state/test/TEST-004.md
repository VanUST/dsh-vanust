---
id: TEST-004
kind: test
title: "Отсрочка без срока или цитаты владельца и кейс без критерия отклоняются при записи"
status: verified
revision: 4
createdAt: 2026-12-02T16:16:20.808Z
updatedAt: 2026-12-02T19:17:25.402Z
authorRole: tester
caseId: otsrochka-bez-sroka-ili-tsitaty-vladeltsa-i-keys-bez-kriteri
command: "node --test tests/b1/ac4-deferral-and-criterion-link.test.mjs"
evidenceRefs: [mx6bw0cc-52zwx-1:red:fail, mx6czjgm-mir52-1:green:pass, mx6iclhn-13od2-1:green:pass]
frozenHash: 9dbe905c406016b81d5fc23f4584abc7b9752205705cbdb3b04e6f5bc51dcc20
reqId: REQ-002
testPath: tests/b1/ac4-deferral-and-criterion-link.test.mjs
---

Запись отсрочки без expiresAt или без цитаты владельца отклоняется, а кейс без связи с действующим критерием требования (criterionId/criteriaHash) отклоняется при записи доказательства.
