---
id: TEST-051
kind: test
title: "Легаси не осталось: привязка не понижает класс, списки классов совпадают, проверки orchestrator и analysis проходят"
status: verified
revision: 4
createdAt: 2026-12-16T10:55:25.802Z
updatedAt: 2026-12-16T11:26:39.127Z
authorRole: tester
caseId: legasi-ne-ostalos-privyazka-ne-ponizhaet-klass-spiski-klasso
command: "node --test tests/cases/debt-legacyfix.test.mjs"
evidenceRefs: [mxq0l2ff-0rfrw-1:red:fail, mxq0l74h-roslq-1:green:pass, mxq1p2jh-kutf9-1:green:pass]
frozenHash: 1c74f585708d77285ad73c44a0dcf79ab8480f5a8d9d8535166ec170cd9ad543
reqId: R-LEGACYFIX
testPath: tests/cases/debt-legacyfix.test.mjs
---

После ревью легаси не остаётся обходов и расхождений: attach не понижает класс задачи, класс и требования берутся из строки, более лёгкий явный класс — отказ; списки классов в схеме, проверках, сообщениях и документации совпадают (L0, L1, L2, ops), старые исключения для CRITIC убраны, мёртвые ссылки (confirmSpec и подобные) удалены; проверки orchestrator и analysis проходят, новые случаи покрыты пробами. Критерии R-LEGACYFIX AC-1..AC-3.
