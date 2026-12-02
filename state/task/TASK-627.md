---
id: TASK-627
kind: task
title: "Реализация: долг доказательств — счётчик, гейт debt_limit, панель (ARCH-DEBT-1)"
status: done
revision: 6
createdAt: 2026-12-02T10:52:29.076Z
updatedAt: 2026-12-02T11:22:10.296Z
boardId: task-mx60b895-km94cw
nonScope: ["docs/cases/** — кейс пишет TESTER", "ревизия 100+ требований — отдельная задача оркестратора", "профиль, персоны, развёртывание", "схема записи анализа"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-331, REQ-332, REQ-333, REQ-334]
resultEvidence: ["debt(cwd) в plugins/analysis/store.mjs с DEBT_THRESHOLD=10; тесты plugins/analysis 5/5", "гейт debt_limit в delegate_task: отказ с тремя старейшими, waiver в журнал, исключения attach/TESTER/CRITIC/read-only; тесты orchestrator 13/13", "DEBT в index.json/snapshot.md/ленте и первым числом шапки панели (DebtList); тест debt-count.test.mjs", "продуктовый прогон: DEBT 11/10, REFUSAL, WAIVED, JOURNAL_WAIVERS, INDEX_DEBT, SNAPSHOT_DEBT", "TEST-144 verified (mx617tsk-niuwg-1); case_gate зелёный; make verify exit 0", "красный на HEAD: mx617qgw-r64qn-1 exit 1, контроль mx617mtm-uydkv-1 exit 1"]
resultSummary: "CT-DEBT реализован по ARCH-DEBT-1: debt(cwd) с единственной константой порога, гейт debt_limit с waiver в журнале, DEBT в проекциях/ленте/панели (первое число и DebtList). Продуктовый прогон и TEST-144 подтверждают отказ, waiver и совпадение числа; make verify exit 0, красный на HEAD сохранён."
role: BACKEND
scope: [plugins/analysis/, plugins/orchestrator/, plugins/project-state/, plugins/state-feed/, plugins/project-state-panel/client.js]
---

Реализовать CT-DEBT по решению ARCH-DEBT-1: debt(cwd) в plugins/analysis/store.mjs (count/threshold/items/lastTracedClosure, DEBT_THRESHOLD=10 — одна константа); гейт debt_limit в delegate_task (пропускает attach/TESTER/CRITIC/read-only, debtWaiver в журнал); проекции debt в state/views/index.json и строку - DEBT: в snapshot.md через debtSource ядра состояния; строку DEBT в дельте ленты; первое число шапки панели и бейджа State = debt.count с переходом к списку. Доказать тестами и make verify.
