---
id: TEST-076
kind: test
title: "Результат ребёнка сохраняется до завершения и переживает прерванный wait"
status: verified
revision: 5
createdAt: 2026-12-21T15:06:58.444Z
updatedAt: 2026-12-21T15:09:32.266Z
authorRole: tester
caseId: rezultat-rebenka-sokhranyaetsya-do-zaversheniya-i-perezhivae
command: "node docs/cases/h13-reliability/r53-child-result-persisted.mjs"
evidenceRefs: [mxxeserv-ldsf6-1:red:fail, mxxesr2l-pgrmw-1:green:pass, mxxeukkx-t0hun-1:red:fail, mxxeuzmg-ytsyv-1:green:pass]
frozenHash: 6cb2131af207b433d1d4441204908d53c82e81994458d562eb703e3cd5dafbb3
reqId: R-H53
testPath: docs/cases/h13-reliability/r53-child-result-persisted.mjs
---

R-H53 (REQ-109, ARCH-H-23): результат ребёнка сохраняется до завершения, а не только после него; прерванный task_wait возвращает последнее сохранённое состояние или результат; потеря wait не удаляет уже полученный результат. Связывает TASK task-mxxarswq-wxtrw8 и task-mxxaujpp-1c2rtp.
