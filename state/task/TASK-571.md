---
id: TASK-571
kind: task
title: "Qwen — не уводить архитектора в fallback из-за отсутствия credential record"
status: review
revision: 6
createdAt: 2026-12-21T12:03:22.971Z
updatedAt: 2026-12-21T12:10:30.794Z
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
role: BACKEND
scope: [plugins/role-model/role-model.mjs, plugins/role-model/test/]
---

Исправить в plugins/role-model/role-model.mjs ошибочный выбор fallback для архитектора Qwen: providerHasCredential(qwen-plus) возвращает false, потому что qwen-plus авторизуется заголовком моста, а не credential record; из-за этого initialRoute/startRouteFor выбирают fallback openai-codex/gpt-6.3-astra xhigh, Astra падает по квоте, а Qwen-архитектор не стартует. Отнеси проверку credential record к провайдерам, для которых она применима (openai-codex), либо иным способом не делай header-auth qwen-plus недоступным по этому признаку; фактическую доступность Qwen проверяет probe оркестратора. Сохрани fallback Astra при реальной недоступности Qwen; тесты role-model и orchestrator; не менять профиль, panel, docs, state; :3080 не перезапускать. Вернуть команды/вывод/коды и что не проверено.
