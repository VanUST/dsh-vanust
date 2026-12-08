---
id: TASK-965
kind: task
title: "Проверить исправление обрезки панели независимо"
status: review
revision: 4
createdAt: 2026-12-08T13:32:02.235Z
updatedAt: 2026-12-08T13:38:40.260Z
acceptance:
  - text: "Красный прогон на старом client.js (HEAD) и зелёный на текущем; кейс automated с testPath/runCommand и testHash."
    done: false
  - text: "Кейс verified, linkedTaskId task-mxeq6zaz-45zhk2; case_gate без блокировок для implementer ux."
    done: false
  - text: "Драйвер лежит в docs/cases/drivers/; рабочее пространство кроме кейсов не изменено."
    done: false
boardId: task-mxeqnhiu-3sgegp
nonScope: ["Не менять client.js, продукт, state/ и :3080; не переписывать кейс под результат."]
owner:
  kind: agent
  label: TESTER
  sessionId: 7286389e-d801-4adb-9ec9-d73b63de6db6
preset: tester
reqIds: [R-3]
role: TESTER
scope: [docs/cases/, docs/cases/drivers/]
sessions:
  - sessionId: 7286389e-d801-4adb-9ec9-d73b63de6db6
    label: TESTER
    role: TESTER
    status: sleeping
---

Проверить исправление обрезки панели независимо: положить драйвер замера из /tmp/ux-layout/proof.mjs в docs/cases/drivers/pv-requirement-card-width.mjs, снять красный на старом client.js из git HEAD (70212fca…) и зелёный на текущем (c59b0b8c…), перевести кейс в automated (testPath, runCommand, testHash), записать прогоны через case_run и оставить кейс verified, привязанным к задаче исправления task-mxeq6zaz-45zhk2.
