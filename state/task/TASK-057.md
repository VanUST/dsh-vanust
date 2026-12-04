---
id: TASK-057
kind: task
title: "E1-CASES Кейсы инструментов роли"
status: cancelled
revision: 6
createdAt: 2026-12-03T19:50:08.431Z
updatedAt: 2026-12-03T19:54:51.409Z
boardId: task-mx7yyixg-tnv9wc
chore: true
choreReason: "E1 связала вывод с профилем, но независимых кейсов нет; на каждый критерий нужен свой."
nonScope: ["Продуктовый код не менять", "Живой сервер не трогать"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-011]
role: TESTER
scope: [docs/cases/, tests/e1/]
---

Три приёмочных кейса для E1, по одному на критерий.

AC-1: набор инструментов роли выводится из её работы, и профиль, не выдающий требуемый инструмент, валит `make verify` (class C, `role_tool_missing`).
AC-2: ключевой инструмент без сервиса/ключа не монтируется (`omitted`) и даёт `tool_key_required`.
AC-3: проверка ловит роль с объявленным инструментом без ключа — наблюдаемый отказ.

Каждый кейс: драйвер на текущем дереве, красный на версии до правки, зелёный сейчас, привязан к `task-mx7ypl5f-ru1ihq`.

Ответ: id кейсов и прогонов, покрытие.
