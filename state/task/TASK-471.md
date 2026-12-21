---
id: TASK-471
kind: task
title: "H03 — расширить приёмку новыми правилами версий и допуска"
status: done
revision: 8
createdAt: 2026-12-18T13:21:11.345Z
updatedAt: 2026-12-18T13:35:46.412Z
acceptance:
  - text: "Решение H03 покрыто кейсами: версия требования, сборка, decisionVersions/planRevisions, допуск зависимой работы, expectedRev/documentHash/operationId; каждый кейс привязан к task-mxqa10f6-3rod5q и имеет обязательные поля."
    done: false
  - text: "Все кейсы H03 имеют измеренные red (прежняя версия, exit 1) и green (текущее дерево, exit 0), status verified; вердикты требований обновлены на новые runId."
    done: false
boardId: task-mxt0o1z8-otvuvs
chore: true
choreReason: "Расширение и переизмерение независимых кейсов H03 после исправлений; это приёмка, а не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/analysis/harness-evolution.json, docs/ARCHITECTURE.md", "Не перезапускать :3080; не менять статус H03; не менять требования; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["red /tmp/h03-red-2-mxqat0: runId mxt0s446-xlf3y-1, mxt0s5bm-p0bd5-1, mxt0s6fv-35xls-1 — exit 1", "green /home/iustimov/dsh-kit: runId mxt0s9vh-i47z7-1 (rights), mxt0sayc-nn63t-1 (versions), mxt0sc0j-hx1l5-1 (rules) — exit 0", "case_gate task-mxqa10f6-3rod5q → ok true, blockers [], drift null; кейсы права/версии/правила verified", "docs/cases/h03-consent/rules.mjs; кейс h03-versiya-trebovaniya... rev 4"]
resultSummary: "Пакет кейсов H03 расширен новым кейсом правил (version требования, buildHash по drift.running, decisionVersions/planRevisions, условие допуска по approvals[], expectedRev/documentHash/operationId). Все три кейса H03 измерены: red на копии без H03 (exit 1), green на текущем дереве (exit 0), status verified; вердикты обновлены, case_gate ok true без блокеров."
role: TESTER
scope: [docs/cases/]
---

После исправлений H03 переизмерь green для docs/cases/h03-consent/rights.mjs и versions.mjs (case_run green, новые runId, case_verify для R-H04, R-H05, R-H06, R-H24). Затем добавь независимый автоматический кейс приёмки (или дополни существующие), покрывающий новые правила H03: requirements[].version (начальное 1, растёт при изменении kind/text/capability/критериев; scope.version не совпадает — отказ), buildHash = sha256 канонического {profileHash, plugins} из drift.running (in-sync; несовпадение/behind/unknown — отказ), decisionVersions и planRevisions (изменение решения/ревизии пункта — отказ без согласия), условие допуска зависимой работы: без approvals[] kind architecture/decision approved/by owner и совпадающего decisionId/хеша запуск зависимой работы запрещён, после согласия разрешён; expectedRev обязателен, хеш документа при приёме сверяется, operationId повторяется безопасно. Кейс привязать к task-mxqa10f6-3rod5q, покрыть AC-1/AC-2, purpose acceptance, automated, realismReviewedBy orchestrator; измерить red на копии без H03 (revert H03 product-файлов к HEAD, сохранив H02) и green на текущем дереве, записать case_verify для покрытых требований. Не меняй продукт; верни пути, runId, вывод, коды возврата и что не удалось проверить.
