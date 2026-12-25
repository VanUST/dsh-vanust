---
id: TASK-515
kind: task
title: "H04 — архитектор только Astra: убрать fallback и вернуть постоянную сессию на Astra"
status: cancelled
revision: 7
createdAt: 2026-12-19T09:06:56.672Z
updatedAt: 2026-12-21T15:11:14.032Z
acceptance:
  - text: "У архитектора нет fallback в config и коде; probe fail даёт отказ без старта на deepseek-flash; повторное использование сессии архитектора фактически выбирает Astra xhigh или отказывает; тесты role-model+orchestrator проходят; названо непроверенное."
    done: false
boardId: task-mxu70xo5-70o202
nonScope: ["Не менять docs/, docs/cases/, docs/analysis/harness-evolution.json, state/, HARNESS-PLAN.md", "Не перезапускать :3080; не выводить секреты; не править файлы сессий вручную", "Не менять требования R-H01–R-H32 и решения ARCH-H-1–16"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H08, R-H10, R-H26]
role: BACKEND
scope: [profile/cordis.patch.yml, plugins/orchestrator/, plugins/role-model/]
---

Исправь причину подмены модели архитектора: (1) в profile/cordis.patch.yml убери fallback у role-model.roles.architect (оставь primary openai-codex/gpt-6.3-astra xhigh), чтобы правило не объявляло запасную модель; (2) в plugins/orchestrator/lib/orch-route.mjs withProbe/delegationRoute: для preset 'architect' при неудачной проверке доступности или отсутствии маршрута НЕ подменяй на deepseek-flash/иной; отказ с именованной ошибкой (например architect_unavailable) и сообщением владельцу; probe-fallback не должен применяться к архитектору; (3) постоянная сессия архитектора 288ab808-b2bb-4e0d-9ffb-37abf4adf210 хранит modelSelection deepseek-official/deepseek-flash high и preset architect; явный маршрут delegate_task её не меняет, поэтому задача 514 выполнилась на deepseek-flash. Найди штатный путь и сделай так, чтобы повторное использование сессии архитектора для делегирования фактически выбирало Astra xhigh (или отказывало, если сессию нельзя переключить), не правя файлы сессии вручную и не трогая секреты; (4) тесты role-model/orchestrator: нет fallback архитектора, probe fail даёт отказ без подмены, чужая/устаревшая modelSelection архитектора при делегировании переводится на Astra или отказывает; (5) запусти тесты plugins/role-model/test и plugins/orchestrator/test, назови команды/вывод/коды; не меняй docs, state, docs/cases, requirements, :3080. Если живое исправление сессии требует перезапуска/UI, назови это и не перезапускай :3080.
