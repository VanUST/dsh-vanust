---
id: TASK-563
kind: task
title: "Qwen-мост: исправить обновление токена и подтвердить reasoning high"
status: review
revision: 6
createdAt: 2026-12-21T11:16:14.567Z
updatedAt: 2026-12-21T11:38:05.502Z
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
role: BACKEND
scope: [tools/qwen-subscription-proxy/server.mjs]
---

Исправить в tools/qwen-subscription-proxy/server.mjs сбой обновления токена Qwen при запросе reasoning_effort: high (502 upstream request failed / TLS-сбой auth.qwen.ai). Проверь реальный POST /v1/chat/completions для qwen4-max с reasoning_effort high через мост 127.0.0.1:18081; добейся 200 и содержательного ответа; если причина в TLS/ALPN/HTTP-прокси/таймауте/refresh-запросе — устрани в мосте; токены не печатать; /v1/models должен отдавать qwen4-max, qwen3.8-max, qwen3.8-flash; :3080 не перезапускать, профиль не устанавливать. Верни команды/вывод/коды и что не проверено.
