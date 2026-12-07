---
id: TASK-869
kind: task
title: "Подтвердить task_wait и телефон свежим процессом записи анализа"
status: done
revision: 5
createdAt: 2026-12-06T19:27:09.121Z
updatedAt: 2026-12-06T19:31:58.523Z
boardId: task-mxc8ga8r-a392zq
nonScope: ["Сервер 3080 не перезапускать", "Продуктовый код не менять", "Кейсы и драйверы не менять", "Записи, кроме названных трёх, не трогать"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-355]
resultEvidence: ["child-wait-control rev 12: R-1 и R-2 proven, evidence mxc8aciq-s79wm-1 exit 0", "phone-access rev 12: R-1 proven, evidence mxc8ag3m-pyl5b-1 exit 0", "panel-owner-view rev 20: документная основа R-1/R-2/R-3", "analysis_check по трём записям: ошибок 0"]
resultSummary: "Требования task_wait и телефона подтверждены свежим процессом: R-1/R-2 и R-1 в proven с прогонами; панели записана документная основа."
role: BACKEND
scope: [docs/analysis/]
---

Подтвердить требования свежим процессом, потому что работающий сервер исполняет старый модуль записи анализа.

Сделай (только запись в docs/analysis через store, свежим node-процессом):
1. child-wait-control: применить proofRuns для R-1 и R-2 — case prervannoe-ozhidanie-zadachi-otvechaet-srazu-soobshchenie-uk, run mxc8aciq-s79wm-1, task task-mxc5ie00-tds5es. Основание уже документное (rev 9). Ожидание: обе требования proven, evidence в trace с exitCode 0, без пометки (failed).
2. phone-access: сначала записать R-1 основу документом (docs/OWNER-BRIEF.md, раздел '## Телефон через Tailscale', sha256 выше, by owner), затем proofRuns — case skhodimost-derzhit-adres-tailnet-v-stroke-connection-profily, run mxc8ag3m-pyl5b-1, task task-mxbyvyi9-ru9ksi. Ожидание: proven + evidence.
3. panel-owner-view: записать R-1/R-2/R-3 основу документом (раздел '## Панель состояния'), статусы оставить unverified — у кейсов панели нет приёмочного красного, подтверждать нечем.
4. После каждой записи прочитать файл и показать: revision, статусы требований, evidence (runId, exitCode), валидность (analysis_check). Прогнать node --test "plugins/analysis/test/*.test.mjs" и привести вывод.
5. Если какая-то запись отказывает — назови код и причину, не подделывай.

Не трогай сервер, кейсы и продуктовый код.
