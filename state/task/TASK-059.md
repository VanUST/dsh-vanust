---
id: TASK-059
kind: task
title: "E2-CASES Кейсы оракула в брифе"
status: cancelled
revision: 6
createdAt: 2026-12-03T19:54:46.446Z
updatedAt: 2026-12-03T19:58:44.034Z
boardId: task-mx7z4hco-7dty06
chore: true
choreReason: "E2 реализована, но независимых кейсов нет; на каждый критерий нужен свой."
nonScope: ["Продуктовый код не менять", "Живой сервер не трогать"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-012]
role: TESTER
scope: [docs/cases/, tests/e2/]
---

Три приёмочных кейса для E2, по одному на критерий.

AC-1: бриф несёт исполняемый оракул (явная команда или критерии как measure).
AC-2: новая делегация без oracle, acceptance и criteria отказывает `oracle_required` до создания строки; attach не ломается.
AC-3: бриф без цели печатает `MISSING` — отсутствие видно.

Каждый кейс: драйвер на текущем дереве, красный на версии до правки, зелёный сейчас, привязан к `task-mx7z1nra-kacp4b`.

Ответ: id кейсов и прогонов, покрытие.
