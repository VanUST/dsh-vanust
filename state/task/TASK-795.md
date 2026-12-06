---
id: TASK-795
kind: task
title: "Связь решения и покрытие критериев в матрице"
status: done
revision: 5
createdAt: 2026-12-05T20:01:31.207Z
updatedAt: 2026-12-05T20:11:55.836Z
boardId: task-mxau8emg-4ht8wn
nonScope: ["docs/ARCHITECTURE.md — уже обновлён архитектором", "docs/cases/ — не менять", "state/, .dsh/, профиль и сервер", "Упаковка архивов — отдельная задача DEVOPS"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-336]
resultEvidence: ["node --test plugins/project-state/test/coverage.test.mjs → 4 pass, 0 fail, exit 0", "node --test plugins/analysis/test/decision-links.test.mjs → 3 pass, 0 fail, exit 0", "node --test plugins/analysis/test/*.test.mjs → 31 pass, 0 fail, exit 0", "node --test plugins/project-state/test/*.test.mjs → 64 pass, 1 fail: panel-proof-return.test.mjs (карантин, TASK-600; тот же fail на HEAD)", "Файлы: plugins/analysis/store.mjs, plugins/project-state/lib/coverage.mjs, plugins/project-state-panel/client.js (две колонки), новые тесты"]
resultSummary: "ARCH-LINKS-1 исполнен: decisions[].requirementIds с перекрёстной проверкой, строка матрицы несёт criteria, coveredCriterionIds и decisions, общий кейс даёт строку criterion link при однозначном id, панель показывает две колонки. Новые тесты 4/4 и 3/3, набор анализа 31/31; единственный красный — известный карантин panel-proof-return."
role: BACKEND
scope: [plugins/analysis/store.mjs, plugins/analysis/test/, plugins/project-state/lib/coverage.mjs, plugins/project-state/test/coverage.test.mjs, plugins/project-state-panel/client.js]
---

Исполнить ARCH-LINKS-1: в записи анализа решение может назвать requirementIds (необязательное поле, только требования той же записи); матрица покрытия показывает критерии требования с отметкой покрытия и кейсом, покрытые criterionIds и решения требования, а общий кейс, назвавший критерии другой пары, даёт ей строку с причиной criterion link. Панель показывает две новые колонки. Новый тест покрывает сценарий I-1/I-2, требование без кейса, неоднозначный AC-1 и старую запись без criteria.
