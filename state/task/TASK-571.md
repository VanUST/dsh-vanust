---
id: TASK-571
kind: task
title: "Qwen — не уводить архитектора в fallback из-за отсутствия credential record"
status: done
revision: 7
createdAt: 2026-12-21T12:03:22.971Z
updatedAt: 2026-12-24T10:24:56.439Z
acceptance:
  - text: "role-model больше не выбирает fallback Astra для qwen-plus из-за отсутствия credential record; при реальной ошибке Qwen fallback Astra сохраняется."
    done: false
  - text: "Тесты role-model/orchestrator проходят; :3080 не перезапускался; названо что не проверено."
    done: false
boardId: task-mxx87b72-cmbmhc
nonScope: ["Не перезапускать :3080; не менять профиль, orchestrator, taskboard, panel, docs, state", "Не выводить токены/секреты"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H50]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "STATE: 89 unclosed (open 2, review 86, active 1)"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: BACKEND
scope: [plugins/role-model/role-model.mjs, plugins/role-model/test/]
---

Исправить в plugins/role-model/role-model.mjs ошибочный выбор fallback для архитектора Qwen: providerHasCredential(qwen-plus) возвращает false, потому что qwen-plus авторизуется заголовком моста, а не credential record; из-за этого initialRoute/startRouteFor выбирают fallback openai-codex/gpt-6.3-astra xhigh, Astra падает по квоте, а Qwen-архитектор не стартует. Отнеси проверку credential record к провайдерам, для которых она применима (openai-codex), либо иным способом не делай header-auth qwen-plus недоступным по этому признаку; фактическую доступность Qwen проверяет probe оркестратора. Сохрани fallback Astra при реальной недоступности Qwen; тесты role-model и orchestrator; не менять профиль, panel, docs, state; :3080 не перезапускать. Вернуть команды/вывод/коды и что не проверено.
