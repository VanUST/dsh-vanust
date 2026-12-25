---
id: TASK-600
kind: task
title: "Qwen4-Max — усилие по умолчанию xhigh в профиле"
status: done
revision: 4
createdAt: 2026-12-21T16:03:57.628Z
updatedAt: 2026-12-21T16:04:35.271Z
acceptance:
  - text: "В profile/cordis.patch.yml qwen-plus provider reasoning и role-model.roles.architect.reasoningEffort равны xhigh; остальные строки не тронуты; :3080 не перезапускался."
    done: false
boardId: task-mxxgswk2-1hr676
chore: true
choreReason: "Мини-правка профиля по прямой просьбе владельца перед перезапуском."
inline: true
nonScope: ["Не менять установленный профиль ~/.npm/dsh, не перезапускать :3080", "Не менять плагины, docs, state, анализ и план"]
resultEvidence: ["profile/cordis.patch.yml:1165 reasoning: xhigh у провайдера qwen-plus", "profile/cordis.patch.yml:1248 reasoningEffort: xhigh у role-model.roles.architect"]
resultSummary: "В profile/cordis.patch.yml провайдер qwen-plus теперь имеет reasoning: xhigh и маршрут архитектора role-model.roles.architect.reasoningEffort: xhigh (было high); остальные роли и плагины не тронуты. Установленный профиль ~/.npm/dsh и :3080 не менялись."
scope: [profile/cordis.patch.yml]
---

В profile/cordis.patch.yml задать Qwen4-Max усилие по умолчанию xhigh: провайдер qwen-plus reasoning: xhigh и маршрут архитектора role-model.roles.architect.reasoningEffort: xhigh (сейчас оба high). Не менять другие роли, плагины, установленный профиль и :3080; установка и перезапуск будут отдельно.
