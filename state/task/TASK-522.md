---
id: TASK-522
kind: task
title: "H04 — архитектор Astra при пробуждении постоянной сессии"
status: cancelled
revision: 7
createdAt: 2026-12-19T10:20:43.466Z
updatedAt: 2026-12-21T15:11:15.611Z
acceptance:
  - text: "Спящая сессия архитектора при делегировании выбирает Astra xhigh до запроса; повторное делегирование не уходит на deepseek; при невозможности выбора — architect_unavailable без брифа; тесты role-model+orchestrator проходят; названо непроверенное."
    done: false
boardId: task-mxu9ntfd-x06vci
nonScope: ["Не менять docs/, docs/cases/, docs/analysis/harness-evolution.json, state/, HARNESS-PLAN.md", "Не перезапускать :3080; не выводить секреты; не менять требования и решения", "Не добавлять новых агентов и семейств моделей"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H08, R-H10, R-H26]
role: BACKEND
scope: [plugins/role-model/, plugins/orchestrator/]
---

После установки 0.1.154/0.1.19 делегирование архитектору возвращает architect_unavailable: the permanent architect session 288ab808-b2bb-4e0d-9ffb-37abf4adf210 cannot select its owner route openai-codex/gpt-6.3-astra/xhigh; no brief was delivered. Причина: сессия спит, ctx.get('agents').get(childId) === undefined; существующий код в orch-delegate-phase-c.mjs:123–131 требует живой agent.model.select до sendMessage. Исправь корень так, чтобы пробуждённая постоянная сессия архитектора выбирала Astra xhigh ДО первого запроса и брифа: (1) в role-model/agent-created/setup для preset architect принудительно выбирать owner route openai-codex/gpt-6.3-astra xhigh даже при сохранённой modelSelection/requestHeader, не полагаясь на старый agentOptions; для других ролей и человеческих выборов поведение не менять; (2) в orch-delegate-phase-c.mjs не отказывать только из-за отсутствия живого агента: если live.model.select есть — выбрать; если агента ещё нет — отправить сообщение и дать role-model выбрать Astra при создании/пробуждении до запроса; если сессию нельзя перевести на Astra — отказ architect_unavailable без доставки брифа; (3) тесты role-model и orchestrator: спящая сессия (agents.get undefined) + agent/created выбирает Astra xhigh; markdown/сохранённый deepseek не побеждает; повторное делегирование не уходит на deepseek; живой выбор доступен/недоступен; (4) запусти тесты role-model и orchestrator, команды/вывод/коды; не меняй docs, docs/cases, state, запись анализа, HARNESS-PLAN, :3080; если нужна новая упаковка/перезапуск для живой проверки — назови, не перезапускай.
