---
id: TEST-252
kind: test
title: smena-statusa-ne-perechityvaet-proekcii-izmer
status: verified
revision: 11
createdAt: 2026-12-08T16:55:26.378Z
updatedAt: 2026-12-09T11:31:57.813Z
authorRole: tester
caseId: smena-statusa-ne-perechityvaet-proekcii-izmer
command: "node docs/cases/drivers/pv-static-status-window.mjs"
evidenceRefs: [mxexxcot-aufr5-1:red:fail, mxexyl98-k4rzs-1:red:fail, mxexz9bz-81bpl-1:green:pass, mxey5a3m-b0yts-1:green:pass, mxg1nbj5-c5n50-1:green:fail, mxg1qob9-1wiza-1:green:pass, mxg1r7z2-cue0x-1:red:fail, mxg1ryzs-wyda5-1:red:fail, mxg1sjs2-bf367-1:green:pass]
frozenHash: 07b212994b405fe8b5894268ce0543be0a636d4a3b41f4ae5f56c0e52cdc87f1
reqId: R-1
testPath: docs/cases/drivers/pv-static-status-window.mjs
---

Пока панель открыта, она не перечитывает проекции сама: смена статуса меняет только значение в строке, строка и таблица стоят, уведомление и полоса загрузки не появляются; свежие данные и переезд строки — по кнопке Refresh views или при повторном открытии панели.
