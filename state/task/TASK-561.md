---
id: TASK-561
kind: task
title: "Qwen: модели, reasoning high, архитектор на Qwen4-Max и раздельные сессии"
status: cancelled
revision: 13
createdAt: 2026-12-21T11:09:43.964Z
updatedAt: 2026-12-21T13:48:19.574Z
acceptance:
  - text: "В qwen-plus добавлены реальные доступные Qwen-модели; у моделей есть reasoningEfforts и понятный выбор бюджета, default high; реальный запрос с high проходит."
    done: false
  - text: "Архитектор числится на qwen-plus/qwen4-max high; при недоступности Qwen выбирается Astra xhigh, при недоступности Astra — Qwen4-Max high; каждая смена модели создаёт новую сессию, старая не переиспользуется; контексты не пересекаются."
    done: false
  - text: "Тесты role-model/orchestrator/taskboard и проверка профиля проходят; :3080 не перезапускался; названо что не проверено."
    done: false
boardId: task-mxx6aixb-51tvd9
nonScope: ["Не перезапускать :3080; не запускать kit-update --apply; не менять panel/docs/analysis/state; не выводить токены; не писать секреты в профиль"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H48, R-H49, R-H50]
role: BACKEND
scope: [profile/cordis.patch.yml, tools/qwen-subscription-proxy/server.mjs, plugins/role-model/role-model.mjs, plugins/role-model/test/, plugins/orchestrator/lib/orch-route.mjs, plugins/orchestrator/lib/orch-delegate-phase-c.mjs, plugins/orchestrator/test/, plugins/taskboard/lib/service-reads.mjs, plugins/taskboard/taskboard.mjs, plugins/taskboard/test/]
---

Доделать по R-H48–R-H50 и ARCH-H-22: (1) в qwen-plus добавить остальные доступные модели Qwen Plus (определи реальные id через установленный Qwen Code/каталог подписки; не выводи токены) с контекстом/лимитами; обновить /v1/models моста; (2) включить выбор бюджета рассуждений для всех Qwen-моделей: compat thinkingFormat qwen, supportsReasoningEffort, reasoningEfforts (доступные уровни), reasoning default high на провайдере; проверить 200 с high; (3) архитектор: primary qwen-plus/qwen4-max high, fallback openai-codex/gpt-6.3-astra xhigh; role-model не подменяет модель in-session для архитектора, а оркестратор выбирает маршрут до старта и создаёт НОВУЮ сессию, если маршрут отличается от модели сохранённой сессии; маршрут записывать в строку роли taskboard; старые сессии сохраняются, контекст Astra и Qwen не пересекается; probe Qwen/Astra и fallback; (4) тесты role-model/orchestrator/taskboard; проверка профиля; не перезапускать :3080 и не устанавливать профиль; вернуть реальные модели, команды/вывод/коды и что не проверено.
