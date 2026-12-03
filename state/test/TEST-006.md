---
id: TEST-006
kind: test
title: "Проекция панели после обрыва и перезапуска совпадает с журналом"
status: verified
revision: 4
createdAt: 2026-12-02T16:53:17.290Z
updatedAt: 2026-12-02T19:17:33.345Z
authorRole: tester
caseId: proektsiya-paneli-posle-obryva-i-perezapuska-sovpadaet-s-zhu
command: "node --test tests/b4/ac2-panel-projection-after-restart.test.mjs"
evidenceRefs: [mx6d7p09-9qhoa-1:red:fail, mx6eca6x-ff2jf-1:green:pass, mx6icp7i-nhkgz-1:green:pass]
frozenHash: 427719765ad2d7997d98c14695ea474195c165809a620ed873b43b4e0d59e783
reqId: REQ-004
testPath: tests/b4/ac2-panel-projection-after-restart.test.mjs
---

Проекция панели `.dsh/taskboard.rows.json` совпадает с журналом после перезапуска и после каждой подтверждённой записи; окна таймера, в котором строки нет, больше нет.
