---
id: TEST-250
kind: test
title: zakrytie-zadachi-ne-sdvigaet-stroki-paneli-izmer
status: verified
revision: 3
createdAt: 2026-12-08T16:11:36.736Z
updatedAt: 2026-12-08T16:12:04.453Z
authorRole: tester
caseId: zakrytie-zadachi-ne-sdvigaet-stroki-paneli-izmer
command: "node docs/cases/drivers/pv-task-close-row-stability.mjs"
evidenceRefs: [mxewcxpc-f9bil-1:red:fail, mxewd6ud-au1hg-1:green:pass]
frozenHash: 2a17c7874424f53cd736d1eeb4577792165df3008e94df9a860de007e4dd21ff
reqId: R-1
testPath: docs/cases/drivers/pv-task-close-row-stability.mjs
---

Владелец закрывает задачу в панели: строка остаётся на своём месте и показывает новый статус, соседние строки не сдвигаются, уведомление не меняет вёрстку, а во время запроса панелью можно пользоваться.
