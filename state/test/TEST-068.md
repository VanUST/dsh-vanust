---
id: TEST-068
kind: test
title: "C04: обновление без события журнала и недоступная матрица вместо нуля"
status: verified
revision: 3
createdAt: 2026-12-04T16:25:25.299Z
updatedAt: 2026-12-04T16:26:16.133Z
authorRole: tester
caseId: c04-obnovlenie-bez-sobytiya-zhurnala-i-nedostupnaya-matritsa
command: "node docs/cases/drivers/t-live-b11.mjs"
evidenceRefs: [mx9735ka-jmy7e-1:red:fail, mx9744o2-4i7rt-1:green:pass]
frozenHash: 13c601d68620cc006f13e66dd3cd417748d00331dd381321edab2b0c7ff07e95
reqId: REQ-015
testPath: docs/cases/drivers/t-live-b11.mjs
---

REQ-015-C04: обновление подхватывает изменившиеся входные файлы без события журнала; при отсутствии или неполноте проекции панель сообщает, что матрица недоступна, а не что кейсов нет.
