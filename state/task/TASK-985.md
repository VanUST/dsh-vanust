---
id: TASK-985
kind: task
title: "Проверить закрытие задачи без сдвига строк независимо"
status: done
revision: 7
createdAt: 2026-12-08T16:08:43.476Z
updatedAt: 2026-12-08T16:33:42.853Z
acceptance:
  - text: "Драйвер замера лежит в docs/cases/drivers/ (перенос из /tmp/ux-close/measure.mjs); кейс zakrytie-zadachi-ne-sdvigaet-stroki-paneli переведён в automated с testPath/runCommand/testHash."
    done: false
  - text: "Красный на прежнем client.js (6932a3a5…) — строка уезжает/блокировка; зелёный на текущем (e10c8e45…) — строка на месте, наведение работает; кейс verified, привязан к task-mxevzwh3-asrvls."
    done: false
  - text: "Продукт не менялся; поверхность кейса — plugins/project-state-panel/."
    done: false
boardId: task-mxew8zh0-gzweaf
nonScope: ["Не менять продукт, state/ и :3080; не переписывать кейс под результат."]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-1]
role: TESTER
scope: [docs/cases/, docs/cases/drivers/]
---

Независимо проверить исправление: перенести драйвер замера в docs/cases/drivers/, снять красный на прежнем client.js (6932a3a5) и зелёный на текущем (e10c8e45), перевести кейс в automated, записать прогоны через case_run, кейс verified и привязан к задаче закрытия.
