---
id: TASK-566
kind: task
title: "Поднять Qwen-мост 18081 и проверить доступность для архитектора"
status: review
revision: 6
createdAt: 2026-12-21T11:32:10.710Z
updatedAt: 2026-12-21T11:54:26.940Z
acceptance:
  - text: "Мост на 127.0.0.1:18081 запущен и переживает перезапуск DSH; /health и /v1/models отвечают 200."
    done: false
  - text: "POST qwen4-max reasoning_effort high возвращает 200; :3080 не перезапускался; лог без токенов."
    done: false
boardId: task-mxx73a0o-i25jom
chore: true
choreReason: "Запуск локального Qwen-моста для маршрута архитектора после перезапуска DSH."
nonScope: ["Не перезапускать :3080; не менять профиль, плагины, state, docs, panel", "Не выводить токены и секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: [tools/qwen-subscription-proxy/]
---

Запустить локальный Qwen-мост tools/qwen-subscription-proxy/server.mjs на 127.0.0.1:18081 после перезапуска DSH и убедиться, что он отвечает: GET /health 200, GET /v1/models 200 (qwen4-max, qwen3.8-max, qwen3.8-flash), реальный POST /v1/chat/completions qwen4-max reasoning_effort high 200. Сделать запуск устойчивым (фон/сервис по существующей практике, чтобы пережил перезапуск DSH; не :3080), лог без токенов. :3080 не останавливать и не перезапускать; профиль/код не менять; вернуть PID/команду/вывод/коды и что не проверено.
