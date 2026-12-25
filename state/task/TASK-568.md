---
id: TASK-568
kind: task
title: "Qwen-архитектор: probe не должен обрывать Qwen4-Max high за 5 секунд"
status: done
revision: 7
createdAt: 2026-12-21T11:40:28.863Z
updatedAt: 2026-12-24T10:24:46.339Z
acceptance:
  - text: "Probe qwen-plus/qwen4-max на живом мосте не даёт ложный probe-timeout и возвращает ok; бюджет openai-codex не ухудшен."
    done: false
  - text: "Тесты orchestrator проходят; :3080 не перезапускался; названо что не проверено."
    done: false
boardId: task-mxx7e2nz-efjhgk
nonScope: ["Не перезапускать :3080; не менять профиль, role-model, taskboard, panel, docs, analysis, state", "Не выводить токены/секреты"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H50]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "STATE: 89 unclosed (open 2, review 86, active 1)"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: BACKEND
scope: [plugins/orchestrator/lib/orch-route.mjs, plugins/orchestrator/test/]
---

Исправить ложную недоступность Qwen-архитектора: provider probe маршрута qwen-plus/qwen4-max завершился probe-timeout (5 с), хотя мост 127.0.0.1:18081 отвечает 200 и реальный запрос qwen4-max reasoning_effort high проходит. Увеличь бюджет probe для qwen-plus (например 60 с) или сделай его провайдер-зависимым, не сокращая проверку для openai-codex; проверь, что `probeModelRoute` для qwen-plus/qwen4-max возвращает ok на живом мосте (без перезапуска :3080), и что тесты orchestrator проходят. Не меняй профиль/role-model/taskboard/panel/docs/state; :3080 не перезапускай; вернуть команды/вывод/коды и что не проверено.
