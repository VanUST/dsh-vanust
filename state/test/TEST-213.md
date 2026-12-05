---
id: TEST-213
kind: test
title: "R-1: запуск из любого каталога — корень проекта и установленный запускатор"
status: verified
revision: 3
createdAt: 2026-12-04T19:36:41.815Z
updatedAt: 2026-12-04T19:36:49.875Z
authorRole: tester
caseId: r-1-zapusk-iz-lyubogo-kataloga-koren-proekta-i-ustanovlennyy
command: "node docs/cases/drivers/t-live-project-root.mjs"
evidenceRefs: [mx9dx6r7-iwrmk-1:red:fail, mx9dx966-x3074-1:green:pass]
frozenHash: af098113d2937d0f9c3133eb4620c2ebf31acfb79dd3e17d42dd64dd215d3496
reqId: REQ-343
testPath: docs/cases/drivers/t-live-project-root.mjs
---

R-1 (REQ-022): запуск сервера из любого каталога работает — журнал, проекции и расхождение принадлежат проекту: событие старта пишется в журнал проекта, корень определяется по трём источникам в объявленном порядке, при отсутствии всех трёх — явное сообщение, два проекта не смешиваются.
