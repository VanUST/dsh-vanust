---
id: TASK-507
kind: task
title: "H04–H05 — обновить архитектуру и руководство по принятым решениям"
status: done
revision: 7
createdAt: 2026-12-19T08:39:36.051Z
updatedAt: 2026-12-21T11:00:21.271Z
acceptance:
  - text: "ARCHITECTURE.md и GUIDE.md описывают контракт H04/H05 (панели/журнал, равенство, ask/reply, подготовка/повтор/preparationId, buildHash против отпечатка прогона, R-H27); check-documentation --documents-only и check-glossary проходят; команды/вывод/коды возврата названы."
    done: false
boardId: task-mxu61q3n-pz7rjy
chore: true
choreReason: "Актуализация действующего описания после H04/H05; не реализация требования."
nonScope: ["Не менять код, плагины, scripts/, state/, docs/cases/, docs/analysis/harness-evolution.json, HARNESS-PLAN.md", "Не менять требования R-H01–R-H27 и решения ARCH-H-1–11; не перезапускать :3080"]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["docs/ARCHITECTURE.md:52, :64–66; docs/GUIDE.md:388–408 обновлены", "node scripts/check-documentation.mjs --documents-only → documentation ok, exit 0", "node scripts/check-glossary.mjs → glossary ok, exit 0", "H04/H05 драйверы exit 0 (permanent, ask-reply, route-panels, preparation, retry, scenario)"]
resultSummary: "docs/ARCHITECTURE.md и docs/GUIDE.md обновлены по H04/H05: две панели и родные ленты, ask/reply без журнала родителя, постоянный архитектор Astra xhigh без fallback, снимок вопроса/architect_answer_stale/waitUntil, preparationId/groupKey/attemptNo, подтверждённый causeId, affected[] с runId:null, повтор с подготовкой, одно расследование на causeId, R-H27, buildHash против отпечатка прогона. check-documentation --documents-only и check-glossary проходят."
role: DOCS
scope: [docs/ARCHITECTURE.md, docs/GUIDE.md, docs/TERMINOLOGY.md]
---

Обнови docs/ARCHITECTURE.md и docs/GUIDE.md по итогам H04/H05 и ревью (без изменения требований и кода): граница панели и журнала родителя (две переключаемые панели в заголовке чата открывают родные ленты; вопрос/ответ через ask/reply дословно; в журнал родителя не пишем; оркестратор и архитектор равны как собеседники, архитектор — дочерняя сессия без управления исполнением; постоянный архитектор Astra xhigh, fallback запрещён, смена только владельцем; снимок вопроса и architect_answer_stale, waitUntil — отметка, бриф из 10 полей); владелец подготовки и повтора (preparation/groupKey/preparationId, запись подготовки с probe и causeId только при подтверждённой недоступности, affected[] с runId:null, открытые строки по отсутствию более позднего успешного прогона, повтор выполняет подготовку, одно расследование на causeId в задаче доски); buildHash из drift.running при in-sync против отпечатка прогона (run-fingerprint описывает тест и поверхность кейса, не окружение); R-H27: сценарный кейс требует промежуточные шаги и checks. Проверь, что текст не опережает исправление H05 (повтор и подготовка исправляются параллельно; опиши целевой контракт после исправления, если не уверен — отметь). Запусти node scripts/check-documentation.mjs --documents-only и node scripts/check-glossary.mjs; верни команды/вывод/коды возврата и что не проверено. Не меняй код, требования, запись анализа и state/; :3080 не перезапускай.
