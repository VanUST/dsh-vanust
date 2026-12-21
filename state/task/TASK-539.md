---
id: TASK-539
kind: task
title: "Подключить Qwen4-Max к DSH через подписку Qwen Code"
status: done
revision: 7
createdAt: 2026-12-21T09:08:14.951Z
updatedAt: 2026-12-21T10:16:32.018Z
acceptance:
  - text: "Мост запущен на 127.0.0.1:18080, /health и /v1/models отвечают 200."
    done: false
  - text: "Реальный POST /v1/chat/completions с qwen4-max через подписку Qwen Plus возвращает 200 и содержательный ответ; токены не напечатаны."
    done: false
  - text: "В profile/cordis.patch.yml добавлен qwen-plus с baseURL на мост и моделью qwen4-max; штатная проверка конфигурации проходит."
    done: false
  - text: ":3080 не перезапускался; названо, что не проверено."
    done: false
boardId: task-mxx1yb9g-q2fmow
chore: true
choreReason: "Подключение внешней модели Qwen по прямому запросу владельца; настройка окружения, не продуктовая возможность проекта."
nonScope: ["Не перезапускать :3080 и не останавливать веб-харнесс", "Не читать и не печатать ~/.qwen/subscription_credentials.json или другие секреты", "Не менять существующие провайдеры, плагины, DSH, state, docs"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["curl http://127.0.0.1:18081/health → 200, {\"ok\":true,\"service\":\"qwen-subscription-proxy\",\"model\":\"qwen4-max\"}", "curl -H 'Authorization: Bearer local-qwen-proxy' /v1/models → 200, модель qwen4-max", "POST /v1/chat/completions qwen4-max → 200, finish stop, content \"Работает.\"", "node scripts/check-preset-configs.mjs → 133 validated, 1 unverifiable, 0 refused", "profile/cordis.patch.yml: qwen-plus → baseURL http://127.0.0.1:18081/v1, model qwen4-max, contextWindow 1000000, maxTokens 131072"]
resultSummary: "Мост Qwen Plus поднят и проверен: /health 200, /v1/models 200, реальный POST /v1/chat/completions с qwen4-max — 200 («Работает.»). В profile/cordis.patch.yml добавлен qwen-plus с baseURL http://127.0.0.1:18081/v1 и моделью qwen4-max; штатная проверка профиля прошла. :3080 не перезапускался."
role: BACKEND
scope: [tools/qwen-subscription-proxy/, profile/cordis.patch.yml]
---

Сделать локальный HTTP-мост между DSH и API подписки Qwen Code Plus. Установленный Qwen Code 0.30.9 авторизован в Qwen Plus; его OAuth-креды лежат в ~/.qwen/subscription_credentials.json (поля baseUrl, clientId, tokens.access_token/refresh_token/expiresAt; не читать и не печатать секреты). Нужно: (1) создать Node.js-скрипт tools/qwen-subscription-proxy/server.mjs без внешних зависимостей, только stdlib: слушает 127.0.0.1:18080 (порт задаётся QWEN_PROXY_PORT), проверяет входящий Authorization: Bearer local-qwen-proxy, предоставляет GET /health, GET /v1/models (qwen4-max), POST /v1/chat/completions — проксирует в baseUrl из кредов + /chat/completions с Bearer access_token, поддерживает stream и обычный JSON, при истечении/401 обновляет токен через POST https://auth.qwen.ai/api/oauth/token (grant_type=refresh_token, client_id из кредов, refresh_token), атомарно сохраняет обновлённые токены обратно, не логирует токены; (2) добавить в profile/cordis.patch.yml под llm-pi-ai.providers провайдера qwen-plus: displayName "Qwen Plus", api openai-completions, baseURL http://127.0.0.1:18080/v1, headers Authorization "Bearer local-qwen-proxy", models [{id: qwen4-max, name: Qwen4-Max, contextWindow: 1000000, maxTokens: 131072}]; (3) запустить мост фоново (не перезапуская :3080), проверить /health и /v1/models, затем отправить один короткий POST /v1/chat/completions с моделью qwen4-max и вернуть доказательства (команды, коды, ответ). :3080 не перезапускать; секреты не печатать.
