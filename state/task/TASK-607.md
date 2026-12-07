---
id: TASK-607
kind: task
title: "B1 Замыкание доказательства и честная статусная модель"
status: done
revision: 15
createdAt: 2026-12-02T16:06:09.477Z
updatedAt: 2026-12-02T19:31:42.760Z
boardId: task-mx6bimt5-xhj0zy
nonScope: ["Панель и её заголовок — задача B3", "Отпечаток сборки и расхождение — задача B2", "Потеря строк доски и её исправление — C1 и B4", "docs/ARCHITECTURE.md и карта дизайна — владелец файла архитектор", "Никаких новых зависимостей и второй формы запуска субагента"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-322, REQ-323]
resultEvidence: ["reports/t-live/README.md — раздел batch-close: red mx6isdjo-1t8nb-1 на копии до B1 (head fe08a3c, exit 1, «a full accepted run proves the requirement»), green mx6isgb4-8ybbl-1 в рабочем дереве (exit 0, criteriaCovered=4)", "docs/cases/runs/odin-progon-.../mx6isgb4-8ybbl-1/batch.json — все четыре проверки b1 в одном прогоне", "recordEvidence dryRun: coveredCriterionIds AC-1..AC-4 → ok, written 2, proven [init-truth/BR-1, init-truth/BR-2]", "case_gate B1: ok=true, blockers=[], 5 связанных кейсов, у batch redSource wrong-product"]
resultSummary: "B1 закрыта на живом доказательстве: один приёмочный прогон исполняет все четыре проверки b1 и покрывает критерии AC-1..AC-4 требований BR-1 и BR-2. Прогон красный на копии до B1 (wrong-product, exit 1) и зелёный на текущем дереве (exit 0). Сервис записи анализа подтверждает BR-1 и BR-2 этим прогоном; без прогона закрытие отказывает."
role: BACKEND
scope: [plugins/analysis/, plugins/taskboard/, plugins/project-state/lib/views.mjs, plugins/project-state/lib/core.mjs, scripts/debt-revision.mjs, tests/b1/]
steps: ["Схема: evidence-объект, статусы, tier, source, expiresAt, ownerQuote, needs-rebrief", "Закрытие задачи: передача ссылок на прогоны и запись доказательства сервисом записи анализа, идемпотентный повтор", "Правило proven: полное покрытие критериев + контрольный отказ; частичное покрытие не подтверждает", "Долг: unverified + violated + просроченные deferred, исключения, граница срока", "Кейсы: active/retired/quarantined и отказ кейса без связи с критерием", "Миграция D1 вхолостую на текущем срезе + проверка на копии с отсрочками", "Убрать массовый перевод в rejected из scripts/debt-revision.mjs", "make test и прогон независимых кейсов"]
stepsDone: 0
---

Реализовать ARCH-EVIDENCE-1 и ARCH-STATUS-1: доказательство требования пишется при закрытии задачи, статусы и долг становятся честными.

Объём:
1. Закрытие задачи передаёт сервису записи анализа ссылки на принятые прогоны кейсов (не текст). Сервис записи анализа — единственный писатель trace[].tasks[].evidence; по успешному закрытию пишет {runId, build:{kind:'tree'|'build', hash}, finishedAt, exitCode, caseId, coveredCriterionIds}. Повтор после обрыва применяет запись без дублей по (требование, задача, caseId, runId). Отказанное закрытие ничего не пишет.
2. Требование переходит в proven только по одному допустимому успешному прогону, покрывающему ВСЕ действующие критерии (criteriaHash записи), плюс сохранённый контрольный отказ на прошлой версии. Частичное покрытие записывается, но не подтверждает и не снимает долг. Сохранить существующий отказ закрыть последнюю связанную задачу по неподтверждённому требованию.
3. Статусы требования: unverified / proven(build,time) / violated / deferred(reason, expiresAt, ownerQuote) / withdrawn(ownerQuote) / superseded(by); tier must|normal|backlog; source {by: owner|agent, quote?}. Прежнее planned читается как unverified. violated — измеренный отказ действующего критерия на проверяемой сборке; контрольный отказ или сбой запуска не считается. Отсрочка: expiresAt в UTC, по умолчанию 14 дней от решения владельца; must откладывает только владелец; истёкшая отсрочка остаётся видимой и снова в долге. Снятие и замена — конечные, по решению владельца.
4. Задача: needs-rebrief (оркестратор через таскборд) до нового брифа, cancelled — конечный; CT-RESTORE считает needs-rebrief открытой строкой, cancelled — закрытой. Кейс: active / retired(supersededBy) / quarantined; вне active не даёт доказательства и не участвует в регрессии.
5. Долг: unverified + violated + просроченные deferred; исключены withdrawn, superseded, backlog и действующие отсрочки. Порог 10 и исключения делегирования не менять. Одно число для оркестратора, панели и ленты; проекция обновляется на границе срока, между границами без изменений входных данных байты прежние.
6. Миграция на D1: перечитать действующие записи, каждой прежней отсрочке expiresAt = время развёртывания + 14 дней, must пометить ownerReview. На текущем срезе отложенных 0 — миграция обязана пройти вхолостую и быть проверяемой на копии с отсрочками.
7. Из scripts/debt-revision.mjs убрать массовый перевод planned/deferred → rejected: оставить только список на проверку без записи.

Ограничения: один писатель трассировки; проекции остаются генерируемыми; форма index.json не должна ломать существующее чтение панели; без новых зависимостей.

Доказательство: make test (полный), плюс независимые кейсы приёмки из B1-CASES (красные на прошлой версии — там этих полей нет).

Приёмка: AC-1..AC-4 ниже.
