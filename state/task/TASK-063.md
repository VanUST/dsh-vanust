---
id: TASK-063
kind: task
title: "E4-CASES Кейсы мутационной проверки"
status: cancelled
revision: 6
createdAt: 2026-12-03T20:04:06.355Z
updatedAt: 2026-12-03T20:17:35.227Z
boardId: task-mx7zghhj-cznygi
chore: true
choreReason: "E4 реализована, но независимых кейсов нет; на каждый критерий нужен свой."
nonScope: ["Продуктовый код не менять", "Живой сервер не трогать"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-014]
role: TESTER
scope: [docs/cases/, tests/e4/]
---

Три приёмочных кейса для E4, по одному на критерий.

AC-1: кейс, оставшийся зелёным на внесённой поломке, помечается «не поймал»; упавший — «поймал».
AC-2: метрики сходимости видны в `index.json` (`mutation {measured, missed}`) и на панели.
AC-3: измерение сохранено (at, by, mutation, exit, caught, output) и читается как измерение, а не мнение.

Каждый кейс: драйвер на текущем дереве, красный на версии до E4, зелёный сейчас, привязан к `task-mx7zbl7o-23ob3k`.

Ответ: id кейсов и прогонов, покрытие.
