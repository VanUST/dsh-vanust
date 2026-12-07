---
id: TASK-794
kind: task
title: "Решение: связь решения с требованиями и покрытие критериев"
status: done
revision: 4
createdAt: 2026-12-05T19:55:09.743Z
updatedAt: 2026-12-05T20:01:09.576Z
boardId: task-mxau0834-x0nlqw
chore: true
choreReason: "Пункт 3 ревью требует связать решение с требованиями в записи анализа и читать покрытие общего кейса по coveredCriterionIds; это меняет контракт записи анализа и матрицы покрытия, поэтому нужно решение архитектора до реализации."
nonScope: ["plugins/ — не менять код", "docs/cases/ — не менять кейсы", "state/ — не менять журнал", "Не запускать браузер и приёмочные прогоны"]
owner:
  kind: agent
  label: ARCHITECT
  sessionId: 53a546b1-5dc5-4688-8720-7998c00e7889
preset: architect
reqIds: [REQ-331]
resultEvidence: ["docs/ARCHITECTURE.md §2: CT-DECISION и абзац матрицы (criteria, coveredCriterionIds, decisions, criterion link); §4: строка инварианта матрицы", "docs/analysis/init-wave3.json rev 65: решение ARCH-LINKS-1 с причиной и шестью отвергнутыми вариантами", "Названы места правила: plugins/analysis/store.mjs (normalizeDecisions, allow-list), plugins/project-state/lib/coverage.mjs (rowOf, coverageProjection), plugins/project-state-panel/client.js (COVERAGE_COLUMNS, coverageText)", "Названа проверка: plugins/project-state/test/coverage.test.mjs (новый) — его создаёт исполнитель"]
resultSummary: "Решение ARCH-LINKS-1: связь решения с требованием — необязательное requirementIds в записи решения, без второго хранилища; матрица получает criteria, coveredCriterionIds и decisions, общий кейс даёт строку criterion link, неоднозначный AC-n связью не служит. Архитектура и запись анализа обновлены."
role: ARCHITECT
scope: [docs/ARCHITECTURE.md, "docs/analysis/init-wave3.json — чтение", "plugins/analysis/lib/store.mjs — чтение", "plugins/project-state/lib/coverage.mjs — чтение", "plugins/project-state-panel/client.js — чтение", "plugins/project-state/test/ — чтение"]
sessions:
  - sessionId: 53a546b1-5dc5-4688-8720-7998c00e7889
    label: ARCHITECT
    role: ARCHITECT
    status: sleeping
---

Решить пункт 3 ревью: как в записи анализа связать решение с требованиями и как матрица покрытия читает покрытие общего кейса по явно названным критериям (coveredCriterionIds), не заводя второй источник данных. Сейчас decisions в docs/analysis/*.json не знают требований, а state/views/coverage.json (plugins/project-state/lib/coverage.mjs, rowOf) несёт только initiative/requirementId/case/state/run/runState/fingerprint/reason — критерии требования и покрытые критерии прогона в матрице не видны.
