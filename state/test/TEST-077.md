---
id: TEST-077
kind: test
title: "Явный маршрут не подменяется молча, причины probe различимы"
status: verified
revision: 5
createdAt: 2026-12-21T15:07:06.052Z
updatedAt: 2026-12-21T15:09:39.151Z
authorRole: tester
caseId: yavnyy-marshrut-ne-podmenyaetsya-molcha-prichiny-probe-razli
command: "node docs/cases/h13-reliability/r54-explicit-route.mjs"
evidenceRefs: [mxxesghk-voxdm-1:red:fail, mxxesszy-ys1r6-1:green:pass, mxxeunvc-tws41-1:red:fail, mxxev19g-die5t-1:green:pass]
frozenHash: 81f39cefe6682db82b4dce82c47a49392701f068b444408620c264e6cb226ed3
reqId: R-H54
testPath: docs/cases/h13-reliability/r54-explicit-route.mjs
---

R-H54 (REQ-110, ARCH-H-23): явно заданный маршрут не заменяется другим без ведома владельца; таймаут probe назван отдельно от отказа авторизации; владелец видит результат probe и причину, по которой маршрут не выбран.
