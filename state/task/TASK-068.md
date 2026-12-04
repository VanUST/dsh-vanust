---
id: TASK-068
kind: task
title: "B19-CASES Кейсы класса invariant"
status: cancelled
revision: 6
createdAt: 2026-12-03T20:17:29.297Z
updatedAt: 2026-12-03T20:24:49.870Z
boardId: task-mx7zxoxy-k6ma2c
chore: true
choreReason: "B19 реализована, но независимых кейсов нет; на каждый критерий нужен свой."
nonScope: ["Продуктовый код не менять", "Живой сервер не трогать"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [W-2]
role: TESTER
scope: [docs/cases/, tests/b19/]
---

Три приёмочных кейса для B19, по одному на критерий.

AC-1: класс `invariant` допускается только при измеренно зелёном кейсе затронутого требования; на пустой библиотеке — `invariant_unproven`; изменённые критерии — `invariant_criteria_changed`.
AC-2: у контракта регистр `behaviour` меняется только операцией `change` (`contract_register_change_required`), `implementation` — только `mode: invariant` (`contract_register_migration_required`).
AC-3: путь `docs/cases` в scope `invariant`-делегации — отказ `invariant_cases_edit`.

Каждый кейс: драйвер на текущем дереве, красный на версии до B19, зелёный сейчас, привязан к `task-mx7ztkal-tvn7zx`.

Ответ: id кейсов и прогонов, покрытие.
