---
id: TASK-887
kind: task
title: "Панель: реестр живых документов проекта"
status: done
revision: 7
createdAt: 2026-12-06T20:11:16.017Z
updatedAt: 2026-12-06T20:20:40.990Z
acceptance:
  - text: "Панель показывает живые документы с путём и датой."
    done: false
  - text: "Неизмеренный реестр читается как «не измерено»."
    done: false
  - text: "Открытие документа показывает содержимое или названную причину отказа."
    done: false
boardId: task-mxca11qu-q1wovx
owner:
  kind: agent
  label: UX/UI
  sessionId: e6afb6db-3cd9-4dc2-9f89-bd408682f5cb
preset: ux
reqIds: [REQ-362]
resultEvidence: ["66/66 тестов панели, exit 0", "axe: 0 нарушений; четыре скриншота состояний", "docs-mode.test.mjs: недоступный реестр, путь/дата/размер, Esc и отказ чтения"]
resultSummary: "Реестр живых документов добавлен в панель с честным «не измерено» и открытием содержимого; проверен тестами, доступностью и скриншотами."
role: UX/UI
scope: [plugins/project-state-panel/]
sessions:
  - sessionId: e6afb6db-3cd9-4dc2-9f89-bd408682f5cb
    label: UX/UI
    role: UX/UI
    status: sleeping
---

Добавить в панель режим «Документы»: список живых документов проекта с путём, датой и размером, открытие содержимого read-only или названная причина отказа, честное «не измерено» при недоступном реестре; режим достижим клавиатурой.
