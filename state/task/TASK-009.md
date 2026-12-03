---
id: TASK-009
kind: task
title: "B1-CASES Кейсы приёмки B1: доказательство, proven, TTL и долг, запрет отсрочки must"
status: done
revision: 6
createdAt: 2026-12-02T16:06:59.677Z
updatedAt: 2026-12-02T16:46:56.537Z
boardId: task-mx6bjpjb-2l5j5s
chore: true
choreReason: "Независимые кейсы приёмки нужны до реализации B1: без них «доказательство при закрытии» проверялось бы автором изменения, а контракт меняется для taskboard, analysis и проекций."
nonScope: ["Любая правка продуктового кода (plugins/, scripts/) — это задача B1", "Существующие тесты и кейсы не переписывать", "Живой сервер и установленный профиль не трогать"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_list tag b1: 4 кейса, все automated, source agent, authorPreset tester, linkedTaskId task-mx6bimt5-xhj0zy, по одному красному прогону", "tests/b1/ac1-evidence-on-close.test.mjs, ac2-inadmissible-runs.test.mjs, ac3-debt-statuses.test.mjs, ac4-deferral-and-criterion-link.test.mjs, harness.mjs", "Красные прогоны на копии /tmp/b1-wrong-product (git archive HEAD b462f00): runId mx6bvt5j-pdyqi-1, mx6bvvvf-n5xh8-1, mx6bvy0n-y0240-1, mx6bw0cc-52zwx-1 — все exit 1, mode red, redSource wrong-product", "case_gate по B1: все четыре связаны, отказ NOT_MEASURED — ожидаемо до зелёного"]
resultSummary: "Четыре кейса приёмки B1 записаны и измерены красным на копии прошлой версии: AC-1 (доказательство и proven при полном покрытии), AC-2 (частичный, неуспешный и чужой прогон не подтверждают), AC-3 (долг: unverified + violated + просроченные deferred, граница срока, запрет отсрочки must), AC-4 (отсрочка без срока/цитаты и кейс без критерия отклоняются). Все четыре падают по делу с exit 1; зелёный не измерялся и не заявлялся. Найденные дефекты переданы в B1: evidence нормализуется как string[], закрытие не хранит ссылки на прогоны, нет статусов unverified/violated/withdrawn/superseded и полей tier/source/expiresAt/ownerQuote/by, debt() знает только planned, нет проверки связи кейса с критерием, нет запрета агенту откладывать must."
role: TESTER
scope: [tests/b1/, docs/cases/]
steps: ["Прочитать контракт и критерии B1", "Кейс A: доказательство и proven при полном покрытии", "Кейс B: частичное/недопустимое доказательство не подтверждает", "Кейс C: долг, TTL и запрет отсрочки must", "Кейс D: отсрочка без срока/цитаты и кейс без связи с критерием", "Измерить четыре красных прогона и записать кейсы через case_record"]
stepsDone: 0
---

Написать и измерить красные кейсы приёмки для B1 (task-mx6bimt5-xhj0zy) по подтверждённому контракту ARCH-EVIDENCE-1 и ARCH-STATUS-1, до реализации.

Контракт — в записи анализа `docs/analysis/init-truth.json` (decisions ARCH-EVIDENCE-1, ARCH-STATUS-1) и в `reports/checkpoint-a-2026-12-02.md`. Прочитай оба. Критерии B1: AC-1..AC-4 в задаче B1.

Четыре сценария (по одному кейсу на критерий):
A (AC-1). Закрытие задачи с принятым полным прогоном пишет в `trace[].tasks[].evidence` объект `{runId, build:{kind:'tree'|'build', hash}, finishedAt, exitCode, caseId, coveredCriterionIds}` и переводит требование в proven; отказанное закрытие (не в review, без evidence) не пишет ничего.
B (AC-2). Прогон, покрывающий часть критериев, или прогон с неуспешным кодом возврата, или чужой/несуществующий runId не подтверждает требование: оно остаётся unverified и остаётся в долге.
C (AC-3). На фиксированных часах долг считает unverified, violated и просроченные deferred и исключает withdrawn, superseded, backlog и действующие отсрочки; на границе expiresAt число меняется ровно на одну отсрочку; must-требование агент отложить не может.
D (AC-4). Отсрочка без expiresAt или без цитаты владельца отклоняется; кейс без связи с действующим критерием требования (criterionId/criteriaHash) отклоняется при записи.

Как писать: автоматические тесты на `node:test` в `tests/b1/`, каждый привязан к своему критерию. Работай на временных каталогах и сервисах репозитория, никогда не на живом журнале `state/` и не на живом `docs/analysis/`. Проверяй публичную поверхность (сервис записи анализа, закрытие задачи, `debt()`), а не внутренние функции. Без новых зависимостей.

Измерь КРАСНЫЙ прогон на текущем дереве: этих полей и правил ещё нет, поэтому каждый тест обязан упасть по делу (не из-за синтаксиса). Запиши каждый кейс через `case_record`: automated:true, testPath, runCommand, criterionId (AC-n), linkedTaskId `task-mx6bimt5-xhj0zy`, reqId REQ-001 (сценарии A и B) или REQ-002 (C, D), kind regression, tags `b1`, source agent. Поля реальности: realism — «подтверждённый контракт ARCH-EVIDENCE-1/ARCH-STATUS-1, путь закрытия задачи и путь долга», realismReviewedBy `orchestrator`, oracle — «подтверждённое решение ARCH-* и критерий AC-n», failsWhen — «закрытие/долг не пишет или не считает доказательство», trigger — публичный вызов, который это делает. Если сценарий приходится изменить — остановись и верни вопрос, не подменяй сценарий.

Ответ: четыре красных прогона с id кейсов, командой и цитатой падения; отдельной строкой — какие тесты требуют данных, которых в текущем дереве нет, и как B1 должен их подать.
