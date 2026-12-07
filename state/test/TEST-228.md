---
id: TEST-228
kind: test
title: "Карточка требования показывает доказательство из coverage.json и причину устаревания"
status: verified
revision: 5
createdAt: 2026-12-06T19:24:59.476Z
updatedAt: 2026-12-06T19:29:51.819Z
authorRole: tester
caseId: kartochka-trebovaniya-pokazyvaet-dokazatelstvo-iz-coverage-j
command: "node docs/cases/drivers/pv-evidence-card.mjs"
evidenceRefs: [mxc8edth-4ko77-1:green:pass, mxc8jww7-bkgrb-1:red:fail, mxc8jzve-cttb3-1:green:pass]
frozenHash: 852f9dde1b2dd40bcb04612cacc5ea5989bcdff7e04efc7c741d9afd3e358c1b
reqId: REQ-353
testPath: docs/cases/drivers/pv-evidence-card.mjs
---

REQ-353 (R-1 panel-owner-view): карточка требования показывает состояние доказательства из state/views/coverage.json — непокрыто, устарело или не измерено — вместе с причиной; при недоступной или неполной проекции карточка говорит «не измерено», а не рисует пустое доказательство.
