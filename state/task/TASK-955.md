---
id: TASK-955
kind: task
title: "Исправить пакетное закрытие: прогоны из results[]"
status: done
revision: 7
createdAt: 2026-12-08T12:36:15.236Z
updatedAt: 2026-12-08T12:43:32.975Z
boardId: task-mxeonsf9-jlvb50
nonScope: ["Не менять таскборд, правило независимости, запись анализа, кейсы, state/ и :3080; не переписывать кейс и драйвер."]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-2]
resultEvidence: ["Драйвер docs/cases/drivers/r2-batch-close-independence.mjs: до 4/5 exit 1; после 5/5 exit 0", "Кейс r2-paketnoe-zakrytie-svoy-progon-svoey-zadache: verified, revision 7, linkedTaskId task-mxeonsf9-jlvb50, красный mxeoqses-fpeg1-1 (4/5, /tmp/old-r2), зелёный тестера mxeorw0t-6ux08-1 (5/5)", "case_gate: blockers [], runBy tester, redSource wrong-product, testHashOk", "node --test plugins/analysis/test/*.test.mjs → 48/48; plugins/taskboard/test/*.test.mjs → 105/105", "plugins/analysis/analysis.mjs:626-645 — perTaskRuns из results[], fallback на sharedRuns"]
resultSummary: "Пакетное закрытие исправлено: проверка task_close читает прогоны каждой задачи из results[] (perTaskRuns), при отсутствии записи — прежний общий список; задача без прогона по-прежнему отказывает. Правило независимости и таскборд не менялись. Драйвер 4/5 → 5/5; кейс verified с независимым зелёным прогоном тестера; тесты analysis 48/48, taskboard 105/105."
role: BACKEND
scope: [plugins/analysis/analysis.mjs]
---

Исправить воспроизведённый дефект: предварительная проверка записи анализа при task_close читает только общий args.resultRuns/args.result?.runs (plugins/analysis/analysis.mjs:610-634) и не видит прогоны из results[]; поэтому пакетное закрытие с results:[{id:A,runs:[RA]},{id:B,runs:[RB]}] отказывает как «последняя неподтверждённая задача». Таскборд уже передаёт результаты каждой задачи. Дать проверке ту же пару «задача → её прогоны»: для каждого id брать runs из его записи в results[], при её отсутствии — прежний общий список. Не менять правило независимости, не трогать таскборд, не ослаблять отказ для задачи без прогона. Прогнать драйвер (4/5 → 5/5), тесты analysis и taskboard.
