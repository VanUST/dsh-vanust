---
id: TASK-597
kind: task
title: "Свежие токены по причинам с ценой"
status: done
revision: 5
createdAt: 2026-11-30T08:34:46.756Z
updatedAt: 2026-11-30T08:48:33.066Z
acceptance:
  - text: "AC-1: отчёт печатает свежие токены по четырём причинам и их доли"
    done: false
  - text: "AC-2: цена по тарифу deepseek-flash: кэш $0.006/1М, свежий вход $0.30/1М, выход $1.20/1М в пик; вне пика вдвое дешевле; пик 01:00-04:00 и 06:00-10:00 UTC по будням"
    done: false
  - text: "AC-3: существующие ключи анализа сохранены, make session-analysis работает"
    done: false
  - text: "AC-4: проверка падает, если причины сведены в один счётчик"
    done: false
boardId: task-mx30iezd-9iz2jw
nonScope: [plugins/, profile/, state/]
owner:
  kind: agent
  label: BACKEND
  sessionId: 11c03134-4b49-4ac3-ba4c-e5bb0b44f3ef
preset: backend
reqIds: [REQ-321]
resultArtifacts: [scripts/session/analyse-corpus.mjs, scripts/session/check-token-reasons.mjs, docs/cases/fresh-input-tokens-are-split-into-four-causes-and-priced-wit.json]
resultEvidence: ["make session-analysis → exit 0; cost.freshInput.byReason: sessionStart 3,04 млн, compaction 56,7 млн, retry 0,93 млн, growth 126,0 млн", "make token-reasons-check → exit 0 (коллапс в один счётчик отвергнут, 4 × 161 732)", "node scripts/session/check-token-reasons.mjs --analyse <HEAD-версия> → 25 FAIL, exit 1"]
resultSummary: "Разбор журналов делит свежий вход на четыре причины с ценой: старт сессии, сжатие истории, повтор запроса, обычный рост. Печатается через make session-analysis (cost.freshInput.byReason), проверяется целью make token-reasons-check, которая падает при сведении причин в один счётчик. Старые ключи отчёта сохранены."
role: BACKEND
scope: [scripts/session/analyse-corpus.mjs, scripts/session/, Makefile]
sessions:
  - sessionId: 11c03134-4b49-4ac3-ba4c-e5bb0b44f3ef
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Расширить разбор журналов в C:\dsh-kit: свежие (непопавшие в кэш) входные токены раскладываются по причинам — старт сессии, ход со сжатием истории, повтор запроса провайдером, обычный рост — и каждая причина получает долю и цену в долларах по тарифу deepseek-flash с учётом пиковых часов.
