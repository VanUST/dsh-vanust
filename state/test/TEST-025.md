---
id: TEST-025
kind: test
title: "Авария вытесняет работу с чекпоинтом, возобновление продолжает без потерь"
status: verified
revision: 3
createdAt: 2026-12-03T18:53:26.195Z
updatedAt: 2026-12-03T18:53:32.629Z
authorRole: tester
caseId: avariya-vytesnyaet-rabotu-s-chekpointom-vozobnovlenie-prodol
command: "node docs/cases/drivers/t-live-b6.mjs"
evidenceRefs: [mx7wxoti-e594g-1:red:fail, mx7wxqn4-n8yyd-1:green:pass]
frozenHash: a5c7f0fee460f4725f4e43b398be1bf67c715f4c5f2f126bc0589e6ab4b0e9ee
reqId: W-1
testPath: docs/cases/drivers/t-live-b6.mjs
---

B6 (W-1): авария вытесняет активную работу, и вытесненная задача несёт чекпоинт (шаг, сделано, осталось); возобновление продолжает с чекпоинта без потери шагов и результата; кооперативный путь при отсутствии паузы сессии идёт через существующий шов, без обхода.
