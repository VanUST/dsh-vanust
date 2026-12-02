---
id: TASK-618
kind: task
title: "Диагностика: точная ошибка ARCHITECT-ребёнка на живом сервере"
status: done
revision: 5
createdAt: 2026-12-02T10:22:52.162Z
updatedAt: 2026-12-02T10:39:29.163Z
boardId: task-mx5z95hv-578dch
chore: true
choreReason: "Нужен текст ошибки упавшего ARCHITECT-ребёнка и время старта живого сервера — без этого нельзя отличить «фикс не загружен» от «фикс не покрывает точку отказа»."
nonScope: ["запуск сервера и развёртывание", "правки кода и профиля", "новые сессии"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["журнал 4e2264f1: request/header openai-codex/gpt-6.2-sol → assistant/attempt PI_AI_ERROR «Provider is not configured: openai-codex» → model/selection deepseek-official/deepseek-flash → assistant/attempt СНОВА PI_AI_ERROR openai-codex → turn/end error", "живой сервер pid 161576, старт 13:20:32, после установки role-model 0.1.12 в 13:15:07; версия из node_modules 0.1.12", "a3b2ed02 (0.1.11): тот же отказ без переключения; второй ход под 0.1.12: переключение есть, повтор не меняет провайдера", "явный маршрут от оркестратора (deepseek-official/deepseek-flash) ребёнка не убивает — активный ARCH-ребёнок d3507b10 работает"]
resultSummary: "Ошибка названа: PI_AI_ERROR «Provider is not configured: openai-codex» на первом запросе, не при создании агента. role-model 0.1.12 загружен (сервер старше установки) и переключение на deepseek-flash делает, но повторная попытка в том же шаге снова уходит на openai-codex — заголовок запроса не пересобирается."
role: DEVOPS
scope: ["read-only: ~/.dsh/sessions/", "read-only: ~/.dsh/profiles/web/node_modules/@cc/"]
---

Назвать точную ошибку, с которой умирает ARCHITECT-ребёнок на живом сервере: декодировать журнал сессии 4e2264f1 (и a3b2ed02), вывести события turn/end / error / request с текстом, плюс время старта живого `dsh web` и версию role-model в установленном профиле. Ответить: ошибка при создании агента или на первом запросе; какая именно.
