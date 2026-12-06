---
id: TASK-890
kind: task
title: "Подтвердить чужие задачи и реестр документов прогонами кейсов"
status: done
revision: 4
createdAt: 2026-12-06T20:26:27.434Z
updatedAt: 2026-12-06T20:27:59.764Z
boardId: task-mxcakguo-xtptrc
nonScope: ["Сервер не перезапускать", "Кейсы, драйверы и продуктовый код не менять"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 676b3013-465e-423c-9b5f-b852eeb3e54d
preset: backend
reqIds: [REQ-361, REQ-362]
resultEvidence: ["rev 11: R-1 и R-2 proven с evidence", "48/48 тестов анализа", "analysis_check без ошибок, отпечаток совпадает"]
resultSummary: "Два требования записи board-and-panel-extras подтверждены; R-3 остаётся неподтверждённым — для него ещё нет кейса."
role: BACKEND
scope: [docs/analysis/]
sessions:
  - sessionId: 676b3013-465e-423c-9b5f-b852eeb3e54d
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Подтвердить R-1 и R-2 записи board-and-panel-extras прогонами принятых кейсов — свежим процессом, без перезапуска сервера.

Сделай:
1. Прочитай docs/analysis/board-and-panel-extras.json, проверь основу R-1/R-2.
2. Свежим node-процессом через store: proofRuns — R-1 с case chuzhaya-… run mxcae85c-ky90r-1 task task-mxca0tml-t58n4n; R-2 с case rezhim-… run mxcaebgc-00sv9-1 task task-mxca11qu-q1wovx.
3. Покажи revision, статусы, evidence (runId, exitCode), analysis_check.
4. Прогони node --test "plugins/analysis/test/*.test.mjs" и приведи код возврата.
5. Отказ — назови код и причину, не подделывай.
