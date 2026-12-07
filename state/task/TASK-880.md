---
id: TASK-880
kind: task
title: "Подтвердить маршрут модели и действия панели прогонами кейсов"
status: done
revision: 8
createdAt: 2026-12-06T19:54:20.443Z
updatedAt: 2026-12-06T20:05:23.289Z
boardId: task-mxc9f7bo-q6ht2f
nonScope: ["Сервер не перезапускать", "Кейсы, драйверы, продуктовый код не менять", "Другие записи анализа не трогать"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-358, REQ-359]
resultEvidence: ["panel-owner-view rev 35: R-4 и R-5 proven, 5 из 5, analysis_check без ошибок", "R-4 evidence mxc9nauj-am3kn-1 exit 0 (TB-AC-1..3); R-5 evidence mxc9es1y-jek8p-1 exit 0 (OA-AC-1..3)", "node --test plugins/analysis/test/*.test.mjs — 44/44, exit 0"]
resultSummary: "Оба требования подтверждены прогонами кейсов; старый прогон R-4 отклонён кодом evidence_drift и заменён свежим, без подделки."
role: BACKEND
scope: [docs/analysis/]
---

Подтвердить R-4 (маршрут модели на строке) и R-5 (три действия панели) прогонами двух принятых кейсов — свежим процессом, без перезапуска сервера.

Сделай:
1. Прочитай docs/analysis/panel-owner-view.json, проверь основу R-4/R-5.
2. Свежим node-процессом через store: при необходимости привязка specHash, затем proofRuns — R-4 с case stroka-… run mxc9eovb-s6fxi-1 task task-mxc8ta8a-xkotbg; R-5 с case tri-deystviya-… run mxc9es1y-jek8p-1 task task-mxc8tjds-tiophi.
3. Покажи revision, статусы, evidence (runId, exitCode), analysis_check; прогони node --test "plugins/analysis/test/*.test.mjs" и приведи код возврата.
4. Отказ — назови код и причину, не подделывай.
