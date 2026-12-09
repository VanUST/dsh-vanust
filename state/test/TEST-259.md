---
id: TEST-259
kind: test
title: "Закрытие задачи не сдвигает строки панели — AC-1"
status: verified
revision: 5
createdAt: 2026-12-09T13:36:34.282Z
updatedAt: 2026-12-09T13:42:42.891Z
authorRole: tester
caseId: zakrytie-zadachi-ne-sdvigaet-stroki-paneli-ac-1
command: "node docs/cases/drivers/pv-task-close-row-stability.mjs"
evidenceRefs: [mxg6dmma-y3cj7-1:red:fail, mxg6eae5-s7zfk-1:green:pass, mxg6gtks-4nqle-1:red:fail]
frozenHash: a6d1102fae28e72b36509f1faa2464a02f6a1f4d2cee93622de8eb2757e8e0f4
reqId: OV-1
testPath: docs/cases/drivers/pv-task-close-row-stability.mjs
---

Закрытие задачи не блокирует панель и не меняет строки и их высоты; статус меняется на месте, переезд — по Refresh.
