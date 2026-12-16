---
id: TEST-055
kind: test
title: "После перезапуска корень просыпается, а прерванные исполнители получают «продолжить»"
status: verified
revision: 5
createdAt: 2026-12-16T11:16:53.647Z
updatedAt: 2026-12-16T11:27:03.805Z
authorRole: tester
caseId: posle-perezapuska-koren-prosypaetsya-a-prervannye-ispolnitel
command: "node --test plugins/state-feed/test/auto-resume.test.mjs"
evidenceRefs: [mxq1cys6-c48ui-1:red:fail, mxq1d4yx-rl258-1:green:pass, mxq1p4x0-yjppd-1:green:pass]
frozenHash: 9c70d2d2a34679c5131c49b5d88cad92acba2c5ec8470df4f3f9751575ddb554
reqId: R-AUTORESUME
testPath: plugins/state-feed/test/auto-resume.test.mjs
---

После перезапуска харнесса оркестратор получает одно уведомление о незакрытых задачах, чьи исполнители прерваны, называет задачи и владельцев, отправляется один раз на запуск и только при наличии таких задач; прерванные исполнители получают сообщение продолжить, а недоступная сессия оставляет задачу активной и названной в уведомлении. Критерии R-AUTORESUME AC-1..AC-3.
