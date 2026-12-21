---
id: TASK-510
kind: task
title: "H04 — переизмерить кейсы после сведения ask"
status: done
revision: 8
createdAt: 2026-12-19T08:49:59.222Z
updatedAt: 2026-12-19T09:19:48.851Z
acceptance:
  - text: "Кейсы H04 переизмерены после правки ask: red exit 1, green exit 0, новые runId, вердикты обновлены, case_gate без блокеров; ask_root_only и отсутствие дублей проверены или названо ограничение."
    done: false
boardId: task-mxu6f35e-dvtcx6
chore: true
choreReason: "Переприёмка кейсов H04 после исправления находок ревью; не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/ARCHITECTURE.md, docs/analysis/harness-evolution.json", "Не перезапускать :3080; не менять требования; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["red: mxu6j1dm-93civ-1, mxu6j33q-pirpz-1, mxu6j4ci-cq61g-1, mxu6j5px-f2kal-1 — exit 1", "green: mxu6jaov-7846o-1, mxu6jcpc-xg5wx-1, mxu6jitn-bfu8b-1, mxu6jrvt-dq9y9-1 — exit 0", "case_gate task-mxt4gsg2-3nin3y → ok true, blockers [], drift null, checked 71", "ask-reply.mjs: childAsk ask_root_only; permanent.mjs без дублей"]
resultSummary: "После сведения ask кейсы H04 переизмерены: red exit 1 на копии без H04, green exit 0 на текущем дереве; добавлена проверка ask_root_only, убраны дубли между permanent и ask-reply; вердикты R-H03/R-H08/R-H09/R-H10/R-H11/R-H26 обновлены, case_gate без блокеров."
role: TESTER
scope: [docs/cases/]
---

После исправления H04 (askArchitect — одна операция, инструмент ask только корневой, ask_root_only; taskboard/orchestrator тесты 363/363) переизмерь green кейсов H04 docs/cases/h04-architect/{acceptance,permanent,ask-reply,route-panels}.mjs на текущем дереве, при необходимости red на копии без H04 (/tmp/h04-red-architect), обнови case_verify R-H03/R-H08/R-H09/R-H10/R-H11/R-H26 новыми runId и case_gate по task-mxt4gsg2-3nin3y. Также проверь, что существующие H04-кейсы покрывают отказ инструмента ask не корневой сессии или добавь минимальную проверку; убери дубли неполного брифа/снимка между permanent и ask-reply, если это не ослабит кейсы. Продукт не меняй; верни runId, вывод, коды возврата, case_gate и что не проверено.
