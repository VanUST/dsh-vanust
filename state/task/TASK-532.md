---
id: TASK-532
kind: task
title: "H04 — одна кнопка переключения оркестратор/архитектор в обеих лентах"
status: review
revision: 6
createdAt: 2026-12-19T11:10:18.900Z
updatedAt: 2026-12-19T11:27:09.768Z
acceptance:
  - text: "Одна кнопка ArchitectSwitch видна в обеих лентах (оркестратор и архитектор), переключает на пару и доступна с клавиатуры; тесты панели проходят, client.js пересобран; названо непроверенное."
    done: false
boardId: task-mxubfl47-s90y18
nonScope: ["Не менять :3080, profile, state, docs/analysis, docs/cases, требования и решения", "Не менять другие плагины; не перезапускать сервер"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H26]
role: BACKEND
scope: [plugins/project-state-panel/]
---

Исправь ArchitectSwitch в plugins/project-state-panel/src/page.mjs: сейчас он ищет агента только по chatSessionId === sessionId, поэтому в ленте архитектора (sessionId = сессия архитектора) не находит пару и возвращает null — панель исчезает. Сделай одну кнопку переключения «Оркестратор ↔ Архитектор», видимую в ленте обеих сессий: определи текущую сессию как оркестратор (корень чата) или архитектор (sessionId агента); для архитектора найди пару по agent.sessionId === sessionId, корень — agent.chatSessionId; для оркестратора — по chatSessionId === sessionId; кнопка показывает, куда переключится (или текущую/целевую роль понятно), открывает uiWorkspace.openSession целевой сессии; доступна с клавиатуры, aria-label/title; если пары нет — не ломать панель. Обнови/добавь тесты project-state-panel; пересобери client.js штатной командой npm run build в plugins/project-state-panel; запусти тесты панели; не меняй :3080, profile, state, docs/analysis, требования; верни команды/вывод/коды и что не проверено.
