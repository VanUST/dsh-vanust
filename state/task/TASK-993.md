---
id: TASK-993
kind: task
title: "Перемерить кейс статичного окна"
status: done
revision: 6
createdAt: 2026-12-08T17:01:43.410Z
updatedAt: 2026-12-09T11:09:19.213Z
acceptance:
  - text: "case_run кейса smena-statusa-ne-perechityvaet-proekcii-izmer на текущем дереве: успешный прогон, кейс verified снова; testHash драйвера прежний, sha256 client.js 2ccf77e4…"
    done: false
  - text: "Продукт не менялся; прогон записан в библиотеку."
    done: false
boardId: task-mxey520z-b83pba
nonScope: ["Не менять продукт, драйвер и кейс; только прогон."]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-1]
role: TESTER
scope: [docs/cases/]
---

Перемерить кейс статичного окна на текущем дереве: case_run по драйверу pv-static-status-window.mjs, записать успешный прогон, вернуть кейс в verified. Продукт не меняется.
