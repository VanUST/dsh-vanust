---
id: TEST-309
kind: test
title: "Исчезнувший исполнитель получает blocked по триггеру с причиной и сессией"
status: verified
revision: 5
createdAt: 2026-12-21T15:06:50.914Z
updatedAt: 2026-12-21T15:09:30.044Z
authorRole: tester
caseId: ischeznuvshiy-ispolnitel-poluchaet-blocked-po-triggeru-s-pri
command: "node docs/cases/h13-reliability/r52-vanished-executor.mjs"
evidenceRefs: [mxxesd1e-rhego-1:red:fail, mxxesljj-2c3cr-1:green:pass, mxxeugzt-3o2ml-1:red:fail, mxxeuy03-tui77-1:green:pass]
frozenHash: 2b07f6ada281f6095b9d010aa6df75089537eb746ff9bedd6f12810cb652932b
reqId: R-H52
testPath: docs/cases/h13-reliability/r52-vanished-executor.mjs
---

R-H52 (REQ-108, ARCH-H-23): исчезнувший исполнитель получает конечное состояние blocked с причиной и идентификатором сессии; reconcile запускается по триггеру, а не только при загрузке; пропавший исполнитель не оставляет задачу в active без объяснения.
