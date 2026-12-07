---
id: TASK-541
kind: task
title: "Закрыть обход проверок доски через состояние"
status: done
revision: 6
createdAt: 2026-11-29T12:39:27.508Z
updatedAt: 2026-11-29T12:46:10.450Z
boardId: task-mx1tt8x0-bn31n3
chore: true
choreReason: "Критик доказал потерю гарантии: команда состояния закрывает задачу в обход проверок доски (result null, status done). Это дефект, а не новая функция."
nonScope: ["Не менять панель.", "Не менять политику оркестратора."]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["Отказ по коду: done без результата → needs_result, без доказательства → needs_evidence, не из review → needs_review; прошедший проверки close → task_status_board_only («это делает доска»); доска не смонтирована → taskboard_unavailable (fail closed).", "Красный на прежнем коде: exit 1, {\"ok\":true,\"manualFields\":[\"status\"]} вместо error; зелёный после: 2/2, GATE_EXIT=0 (node --test plugins/taskboard/test/state-status-gate.test.mjs).", "Законный путь не сломан: доска переводит задачу в review с результатом и доказательством, task_close → ok:true, статус done; второй тест зелёный до и после правки.", "Наборы: project-state 50/50 exit 0; taskboard 79/80 — падает только давний «panel navigation invariants», он падает и на HEAD без правки (проверено через git stash, HEAD_EXIT=1).", "Кейс zakrytie-zadachi-nelzya-oboyti-komandoy-sostoyaniya verified: красный exit 1, зелёный exit 0."]
resultSummary: "Обход закрыт: статус задачи меняет только доска, команда состояния отказывает теми же кодами (needs_result, needs_evidence, needs_review, task_status_board_only), а законный путь закрытия не тронут."
role: BACKEND
scope: [plugins/project-state/lib/core.mjs, plugins/project-state/index.mjs, plugins/project-state/test/, plugins/taskboard/]
---

Закрой потерю гарантии: сейчас задача закрывается в обход проверок. Критик доказал на копии state/: команда состояния переводит задачу в done с ok:true, хотя инструмент доски этот переход запрещает (needs_result, needs_evidence, needs_review) — status попал в список правимых человеком полей. Сделай: (1) одно место, через которое проходят оба пути; (2) отказ с названной причиной при закрытии без результата и доказательства через состояние; (3) тест, красный на текущем коде и зелёный после правки; (4) проверь, что законный путь не сломан. Верни: где теперь стоит проверка, формат отказа, коды тестов, красный прогон на прежнем коде.
