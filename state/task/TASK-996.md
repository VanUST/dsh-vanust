---
id: TASK-996
kind: task
title: "Вернуть в панель строку метрик мутации (EX-4)"
status: review
revision: 4
createdAt: 2026-12-09T11:23:33.085Z
updatedAt: 2026-12-09T11:25:57.127Z
acceptance:
  - text: "Панель показывает строку метрик мутации из state/views/index.json (поле mutation), в стиле остальных строк; текст и место — как ждёт проверка t-live-e4.mjs."
    done: false
  - text: "Панельные тесты 67/67; других изменений поведения нет."
    done: false
  - text: "Доказательство: grep/прогон теста или стенд; строка появляется при наличии mutation и не ломает вёрстку."
    done: false
boardId: task-mxg1i2ju-8ctpk1
chore: true
choreReason: "Контракт EX-4 требует, чтобы метрики сходимости были видны на панели; панель перестала печатать строку Mutation, два кейса EX-4 красные."
nonScope: ["Не менять службы, state/views, контракт EX-4 и записи анализа; не перезапускать :3080."]
owner:
  kind: agent
  label: UX/UI
  sessionId: f5afc128-4ece-424f-91e2-19665085cae5
preset: ux
role: UX/UI
scope: [plugins/project-state-panel/client.js]
sessions:
  - sessionId: f5afc128-4ece-424f-91e2-19665085cae5
    label: UX/UI
    role: UX/UI
    status: sleeping
---

Вернуть в панель состояния строку метрик мутации из index.mutation, как требует контракт EX-4 и проверка t-live-e4.mjs; строка в стиле остальных, не ломает вёрстку и статичность окна; панельные тесты 67/67.
