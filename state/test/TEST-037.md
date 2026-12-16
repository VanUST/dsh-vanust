---
id: TEST-037
kind: test
title: "План: пункты создаются владельцем как approved, архитектором как proposed, правятся по ревизии и отклоняются с причиной"
status: verified
revision: 9
createdAt: 2026-12-16T08:44:38.261Z
updatedAt: 2026-12-16T09:39:14.723Z
authorRole: tester
caseId: plan-punkty-sozdayutsya-vladeltsem-kak-approved-arkhitektoro
command: "node --test tests/cases/plan-item-crud.test.mjs"
evidenceRefs: [mxpvwv42-kd2qb-1:green:pass, mxpvwyx9-e8g7m-1:red:fail, mxpvx4lb-9bf5y-1:green:pass, mxpxfdkd-u3fud-1:red:fail, mxpxi10r-e69mw-1:green:pass, mxpxppyj-qlgfs-1:red:fail, mxpxuz2n-ye6ra-1:green:pass]
frozenHash: 13b4a73959e0de7ca4e2317d480a2df7369534e5b52f8268b9521c48243a60fd
reqId: R-PLANVIEW
testPath: tests/cases/plan-item-crud.test.mjs
---

Владелец видит план целиком и во времени: несколько пунктов плана, их связи с требованиями, кейсами и задачами; пункты создаются, правятся и отклоняются через /state, а экран даёт формы CRUD (R-PLANVIEW, критерий AC-1: экран показывает несколько пунктов плана и их связи).
