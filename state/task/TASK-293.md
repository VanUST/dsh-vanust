---
id: TASK-293
kind: task
title: "Проверить аудит после интерфейсной задачи критика"
status: cancelled
revision: 1
createdAt: 2026-12-15T12:03:05.710Z
updatedAt: 2026-12-15T12:03:05.710Z
acceptance:
  - text: "audit-preset-composition проходит; строка критика показывает 6 задач, покрытие 100%, пробелов нет; mcp__playwright__* в его наборе."
    done: false
  - text: "surface-lint, check-prompt-budget, check-preset-configs и tests/scripts остаются успешными; остальные роли не изменились."
    done: false
  - text: "Назван порядок для живой сессии: kit-update --apply, затем перезапуск :3080; репозиторий не менялся."
    done: false
boardId: task-mxhibfk3-56nfm2
chore: true
choreReason: "Владелец решил дать критику браузер: роль ломает работающее поведение, половина которого — интерфейс."
nonScope: ["Не менять код, профиль, данные, :3080, стенды."]
owner:
  kind: agent
  label: BACKEND
preset: backend
role: BACKEND
scope: [scripts/audit-preset-composition.mjs]
---

Доказать, что аудит состава с новой строкой MATRIX проходит и считает шесть задач критика, а остальные проверки пресетов успешны.
