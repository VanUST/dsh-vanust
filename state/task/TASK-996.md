---
id: TASK-996
kind: task
title: "Вернуть в панель строку метрик мутации (EX-4)"
status: done
revision: 7
createdAt: 2026-12-09T11:23:33.085Z
updatedAt: 2026-12-09T12:05:37.817Z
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
preset: ux
resultEvidence: ["Строка «Mutation: <measured> measured, <missed> not catching» из index.mutation; драйвер t-live-e4.mjs exit 0; кейсы EX-4 verified mxg1lz6u-5ne03-1 15/15 и mxg1m4l9-hl4ez-1 10/10; панельные тесты 67/67"]
resultSummary: "Строка метрик мутации возвращена в левую колонку панели из index.mutation; пустое поле даёт «not measured», а не нули. Контракт EX-4 выполняется, оба кейса снова зелёные."
role: UX/UI
scope: [plugins/project-state-panel/client.js]
---

Вернуть в панель состояния строку метрик мутации из index.mutation, как требует контракт EX-4 и проверка t-live-e4.mjs; строка в стиле остальных, не ломает вёрстку и статичность окна; панельные тесты 67/67.
