---
id: TEST-057
kind: test
title: "Исходные замеры H01 записаны с методом, повтором и неизмеренным"
status: failing
revision: 12
createdAt: 2026-12-16T14:27:05.672Z
updatedAt: 2026-12-22T15:32:40.648Z
authorRole: tester
caseId: iskhodnye-zamery-h01-zapisany-s-metodom-povtorom-i-neizmeren
command: "node docs/cases/h01-baseline/check.mjs"
evidenceRefs: [mxq85zay-i6ym0-1:red:fail, mxq861t7-0wsfx-1:green:pass, mxq8m0bw-qb5fr-1:red:fail, mxq8m2hf-t7h2x-1:green:pass, mxq8ue4h-izgdn-1:red:fail, mxq8um6g-ayoey-1:green:pass, mxyv4lwm-3opnq-1:green:fail]
frozenHash: 3b5a41eccf284ce11ba3422c960121acf7f2755767f2e8d7f25ccb3e260bba01
reqId: R-H01
testPath: docs/cases/h01-baseline/check.mjs
---

Требование R-H01 (видны затраты времени до проверенного результата; пропущенный замер не заменяют нулём) и R-H21 (задержки интерфейса можно локализовать и сравнить для короткого и длинного чата). Запись H01 должна описывать один объём, версию и среду, содержать холодный и повторный запуск, короткий и длинный чат с раздельными этапами, метод сравнения «после», отдельную формулу потенциальной экономии (N−1)×подготовка, повторный прогон со сверкой чисел и названное неизмеренное.
