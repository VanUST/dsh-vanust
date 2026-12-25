---
id: TASK-563
kind: task
title: "Qwen-мост: исправить обновление токена и подтвердить reasoning high"
status: done
revision: 7
createdAt: 2026-12-21T11:16:14.567Z
updatedAt: 2026-12-24T10:24:22.277Z
acceptance:
  - text: "Причина TLS-сбоя refresh найдена и исправлена в мосте."
    done: false
  - text: "POST /v1/chat/completions qwen4-max с reasoning_effort high возвращает 200 и содержательный ответ; /v1/models отдаёт три модели; :3080 не перезапускался."
    done: false
boardId: task-mxx6ivxr-mw37e9
nonScope: ["Не менять профиль, плагины, panel/docs/analysis/state", "Не перезапускать :3080; не выводить токены и секреты"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H49]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "STATE: 89 unclosed (open 2, review 86, active 1)"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: BACKEND
scope: [tools/qwen-subscription-proxy/server.mjs]
---

Исправить в tools/qwen-subscription-proxy/server.mjs сбой обновления токена Qwen при запросе reasoning_effort: high (502 upstream request failed / TLS-сбой auth.qwen.ai). Проверь реальный POST /v1/chat/completions для qwen4-max с reasoning_effort high через мост 127.0.0.1:18081; добейся 200 и содержательного ответа; если причина в TLS/ALPN/HTTP-прокси/таймауте/refresh-запросе — устрани в мосте; токены не печатать; /v1/models должен отдавать qwen4-max, qwen3.8-max, qwen3.8-flash; :3080 не перезапускать, профиль не устанавливать. Верни команды/вывод/коды и что не проверено.
