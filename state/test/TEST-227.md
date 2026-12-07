---
id: TEST-227
kind: test
title: "Открывающий снимок истории длинного чата ограничен байтами и не теряет сообщения"
status: verified
revision: 4
createdAt: 2026-12-06T19:05:38.856Z
updatedAt: 2026-12-06T19:05:55.906Z
authorRole: tester
caseId: otkryvayushchiy-snimok-istorii-dlinnogo-chata-ogranichen-bay
command: "node docs/cases/drivers/hb-opening-snapshot.mjs"
evidenceRefs: [mxc7oy9x-303b7-1:red:fail, mxc7p57o-qmkj7-1:red:fail, mxc7p7vq-drnmh-1:green:pass]
frozenHash: e42e3c53b2aaaf1e9f40c9babe4c46ad1e672d377beb0e351bd4d659ecf0458a
reqId: REQ-351
testPath: docs/cases/drivers/hb-opening-snapshot.mjs
---

REQ-351 (R-1 panel-performance): владелец открывает чат с длинной историей без многосекундной задержки — открывающий снимок истории ограничен байтами и не содержит нерисуемых записей, при этом последние сообщения и прокрутка до начала целы, а короткий чат рисуется как раньше.
