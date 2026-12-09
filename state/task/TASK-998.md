---
id: TASK-998
kind: task
title: "Перемерить кейс статичного окна"
status: review
revision: 5
createdAt: 2026-12-09T11:27:29.850Z
updatedAt: 2026-12-09T11:28:52.061Z
acceptance:
  - text: "case_run кейса smena-statusa-ne-perechityvaet-proekcii-izmer на текущем дереве (client.js d3611912…): успешный прогон, кейс verified."
    done: false
  - text: "Продукт и драйвер не менялись; прогон записан."
    done: false
boardId: task-mxg1n4lv-rpguln
chore: true
choreReason: "Панель изменилась (строка мутации), поверхность кейса статичного окна изменилась — нужен свежий успешный прогон."
nonScope: ["Не менять продукт, драйвер и кейс; только case_run."]
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: [docs/cases/]
---

Перемерить кейс статичного окна на текущем дереве: case_run по драйверу pv-static-status-window.mjs, успешный прогон, кейс verified.
