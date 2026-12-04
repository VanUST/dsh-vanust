---
id: TEST-067
kind: test
title: "C03: последний измеренный прогон и отпечаток, контроль отличим, отказ до запуска не заменяет"
status: verified
revision: 3
createdAt: 2026-12-04T16:24:31.014Z
updatedAt: 2026-12-04T16:25:21.466Z
authorRole: tester
caseId: c03-posledniy-izmerennyy-progon-i-otpechatok-kontrol-otlichi
command: "node docs/cases/drivers/t-live-b11.mjs"
evidenceRefs: [mx971zu5-l9lo8-1:red:fail, mx972ydl-8a0sr-1:green:pass]
frozenHash: 13c601d68620cc006f13e66dd3cd417748d00331dd381321edab2b0c7ff07e95
reqId: REQ-015
testPath: docs/cases/drivers/t-live-b11.mjs
---

REQ-015-C03: показан именно последний измеренный прогон и его отпечаток (сохранённая сборка, иначе отпечаток измеренных файлов при полном наборе хэшей, иначе неизвестность); контрольный красный отличим от отказа продукта; отказ до запуска не заменяет прогон; принятые доказательства и статус не меняются.
