---
id: TEST-337
kind: test
title: "R-H31 AC-4: предел срабатывает в работе автоматически и даёт владельцу четыре варианта в Owner status"
status: verified
revision: 5
createdAt: 2026-12-23T10:42:34.383Z
updatedAt: 2026-12-23T10:48:46.795Z
authorRole: tester
caseId: r-h31-ac-4-predel-srabatyvaet-v-rabote-avtomaticheski-i-daet
command: "node docs/cases/h24-h10-gaps/r31.mjs"
evidenceRefs: [my008agm-254d6-1:red:fail, my008hjy-9yhkw-1:green:fail, my00fd0d-vs4d7-1:green:pass]
frozenHash: cf8ade7c340f1c9ed428f80ba5ce829f6ad513cba1bad83bf99c00cfe9ee40f1
reqId: R-H31
testPath: docs/cases/h24-h10-gaps/r31.mjs
---

R-H31 AC-4: При достижении предела затронутая работа не продолжается автоматически; владелец получает четыре варианта: продолжить с пересмотренной оценкой, сократить до минимального полезного результата, остановить с сохранением доступного результата, вернуться к предыдущему состоянию, если возможно; независимая работа не блокируется.
