---
id: TASK-872
kind: task
title: "Подтвердить требования панели прогонами трёх кейсов"
status: done
revision: 6
createdAt: 2026-12-06T19:31:56.580Z
updatedAt: 2026-12-06T19:36:53.684Z
boardId: task-mxc8mglh-dh7vfx
nonScope: ["Сервер не перезапускать", "Кейсы, драйверы, продуктовый код не менять", "Другие записи анализа не трогать"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-353, REQ-354, REQ-357]
resultEvidence: ["panel-owner-view rev 22: R-1, R-2, R-3 proven с evidence exit 0", "analysis_check: ошибок 0; node --test plugins/analysis/test/*.test.mjs — 41/41"]
resultSummary: "Требования панели подтверждены тремя прогонами свежим процессом; запись валидна."
role: BACKEND
scope: [docs/analysis/]
---

Подтвердить требования панели прогонами трёх принятых кейсов — свежим процессом, без перезапуска сервера.

Сделай:
1. Прочитай docs/analysis/panel-owner-view.json; проверь основу R-1/R-2/R-3.
2. Свежим node-процессом через store: при необходимости привязка specHash, затем proofRuns — R-1 с case kartochka-… run mxc8jzve-cttb3-1 task task-mxc53tir-h5wgzg; R-2 с case pravka-… run mxc8k778-ypzj8-1 task task-mxc53tir-h5wgzg; R-3 с case tri-polya-… run mxc8khqm-r8rwb-1 task task-mxc5kivn-suxycm.
3. Покажи revision, статусы, evidence (runId, exitCode), analysis_check; прогони node --test "plugins/analysis/test/*.test.mjs" и приведи код возврата.
4. Отказ — назови код и причину, не подделывай.
