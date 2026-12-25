---
id: TASK-573
kind: task
title: "Qwen-архитектор: переключать модель существующей сессии при пробуждении"
status: done
revision: 8
createdAt: 2026-12-21T12:10:03.993Z
updatedAt: 2026-12-24T10:25:11.680Z
acceptance:
  - text: "Причина падения живого Qwen-архитектора названа по транскрипту/логам; исправлен выбор модели в существующей сессии (id 288 сохраняется), маршрут qwen-plus/qwen4-max high реально применяется."
    done: false
  - text: "Тесты role-model/orchestrator/taskboard проходят; :3080 не перезапускался; названо что не проверено."
    done: false
boardId: task-mxx8g4b5-mr5r9b
nonScope: ["Не перезапускать :3080; не менять профиль, panel, docs, analysis, state, tools/qwen", "Не выводить токены/секреты"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H50]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "STATE: 89 unclosed (open 2, review 86, active 1)"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: BACKEND
scope: [plugins/role-model/role-model.mjs, plugins/role-model/test/, plugins/orchestrator/lib/, plugins/orchestrator/test/, plugins/taskboard/taskboard.mjs, plugins/taskboard/lib/, plugins/taskboard/test/]
---

Диагностировать и исправить живой вызов постоянного архитектора после перезапуска: delegate_task роли ARCHITECT возвращает route qwen-plus/qwen4-max role-rule, но сессия 288ab808... завершается child error через ~6 с, а taskboard route становится openai-codex/gpt-6.3-astra xhigh; Qwen-архитектор не отвечает. Проверь транскрипт сессии 288 (zstd), логи role-model/orchestrator, убедись, какая модель реально вызывается и какая ошибка (Astra quota или Qwen); исправь выбор модели при пробуждении/возобновлении существующей сессии так, чтобы архитектор реально работал на qwen-plus/qwen4-max high в той же сессии (id 288 не менять), fallback Astra сохранялся, переключатель оркестратор/архитектор и главный чат обновлялись по ARCH-H-22; если нужно — правь plugins/role-model/role-model.mjs, plugins/orchestrator/lib/*, plugins/taskboard/* в пределах задачи. Тесты role-model/orchestrator/taskboard; :3080 не перезапускать; профиль не менять; вернуть реальную причину, команды/вывод/коды и что не проверено.
