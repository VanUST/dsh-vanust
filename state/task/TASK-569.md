---
id: TASK-569
kind: task
title: "Диагностика падения Qwen-архитектора: найти реальную ошибку запроса"
status: cancelled
revision: 8
createdAt: 2026-12-21T11:50:48.450Z
updatedAt: 2026-12-21T13:48:11.303Z
acceptance:
  - text: "Точная причина падения Qwen-архитектора найдена и подтверждена минимальным запросом/логом; если дефект в мосте — исправлен и проверен streaming high запросом."
    done: false
  - text: ":3080 и профиль не менялись; названо что не проверено."
    done: false
boardId: task-mxx7rcov-xu3o4x
nonScope: ["Не перезапускать :3080; не менять профиль, role-model, orchestrator, taskboard, panel, docs, state", "Не выводить токены/секреты"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H50]
role: BACKEND
scope: [tools/qwen-subscription-proxy/server.mjs]
---

Диагностировать реальную ошибку при вызове роли ARCHITECT на qwen-plus/qwen4-max high: мост 127.0.0.1:18081 отвечает на простой POST 200, но дочерняя сессия архитектора падает (child ended with error), после чего маршрут в taskboard становится openai-codex/gpt-6.3-astra xhigh (fallback на недоступную Astra). Проверь: (1) streaming-запрос `stream:true` с reasoning_effort high и tool/usage параметрами через мост; (2) фактическую ошибку из логов DSH/сессии/роль-модели, если доступны (не печатать токены); (3) не связано ли падение с reasoningEfforts/ответом Qwen, tool-calls, форматом finish/usage или bridge; (4) воспроизведи минимальный запрос, похожий на DSH, и назови точный код/сообщение ошибки. Если дефект в мосте — исправь tools/qwen-subscription-proxy/server.mjs; если в конфиге/маршруте/DSH — не меняй, верни точную причину с file:line и предложением. :3080 не перезапускать, профиль/плагины/state/docs не менять; вернуть команды/вывод/коды и что не проверено.
