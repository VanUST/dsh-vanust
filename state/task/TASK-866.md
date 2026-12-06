---
id: TASK-866
kind: task
title: "Кейс приёмки: открывающий снимок истории ограничен байтами"
status: cancelled
revision: 6
createdAt: 2026-12-06T19:04:07.096Z
updatedAt: 2026-12-06T19:33:29.958Z
boardId: task-mxc7mp3f-lcieqk
nonScope: ["Продуктовый код и установленный пакет: не менять; патч уже есть, тестировщик его только проверяет", "Живой сервер 3080 не трогать", "Другие кейсы и драйверы не менять"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-351]
role: TESTER
scope: [docs/cases/]
---

Написать и измерить независимый кейс приёмки для R-1 (REQ-351): открывающий снимок истории длинного чата ограничен байтами и не содержит нерисуемых записей, при этом последние сообщения и прокрутка целы.

Что измерять (ожидаемое — из требования и замера, не из кода патча):
1. Зелёный: с патченной копией пакета (scripts/harness-history-budget.mjs --apply, копия в .tmp/history-budget/patched/) открывающий снимок на самом большом логе ≤ 512 КиБ, hasMore true, последние шесть сообщений присутствуют, ни одна рисуемая запись не потеряна относительно непатченного снимка, прокрутка доходит до начала без дублей.
2. Красный: та же проверка на непатченной копии установленного пакета — снимок 2,4 МБ и утверждение о потолке падает по названной причине, а не из-за сломанной подготовки.
3. Короткий чат: снимок не изменился ни на байт.

Драйвер: docs/cases/drivers/hb-opening-snapshot.mjs, команда `node docs/cases/drivers/hb-opening-snapshot.mjs`, относительная, cwd — корень дерева. Записать кейс через case_record: reqId REQ-351, criterionId P-AC-1, coveredCriterionIds P-AC-1..3, linkedTaskId task-mxc78bm1-ai84q0, purpose acceptance, automated true, testPath/runCommand, failsWhen/trigger/oracle/realism, negativeControl. Красный записать через case_run mode red или, если раннер откажет (WRONG_PRODUCT_HEAD_NOT_PREVIOUS / EPERM symlink), ручным наблюдением с названной причиной.
