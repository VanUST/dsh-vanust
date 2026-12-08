---
id: TASK-978
kind: task
title: "Перемерить кейс R-1 на текущем дереве"
status: review
revision: 4
createdAt: 2026-12-08T14:54:03.121Z
updatedAt: 2026-12-08T14:55:03.692Z
acceptance:
  - text: "Кейс перемерен на текущем дереве (коммит 68e8d68): green через case_run, кейс verified, runId назван."
    done: false
  - text: "Продукт, state/ и записи анализа не менялись; драйвер не переписывался."
    done: false
boardId: task-mxetkxii-1agt73
nonScope: ["Не менять продукт, драйвер, state/ и :3080. Не переписывать кейс под результат."]
owner:
  kind: agent
  label: TESTER
  sessionId: 7286389e-d801-4adb-9ec9-d73b63de6db6
preset: tester
reqIds: [R-1]
role: TESTER
scope: [docs/cases/, docs/cases/drivers/]
sessions:
  - sessionId: 7286389e-d801-4adb-9ec9-d73b63de6db6
    label: TESTER
    role: TESTER
    status: sleeping
---

Перемерить кейс R-1 на текущем дереве (коммит 68e8d68) и записать успешный прогон через case_run: кейс verified, runId и testHash названы. Продукт и драйвер не менять.
