---
id: TASK-597
kind: task
title: "Свежие токены по причинам с ценой"
status: active
revision: 2
createdAt: 2026-11-30T08:34:46.756Z
updatedAt: 2026-11-30T08:34:47.184Z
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
role: BACKEND
scope: [scripts/session/analyse-corpus.mjs, scripts/session/, Makefile]
sessions:
  - sessionId: 11c03134-4b49-4ac3-ba4c-e5bb0b44f3ef
    label: BACKEND
    role: BACKEND
    status: active
---

Расширить разбор журналов в C:\dsh-kit: свежие (непопавшие в кэш) входные токены раскладываются по причинам — старт сессии, ход со сжатием истории, повтор запроса провайдером, обычный рост — и каждая причина получает долю и цену в долларах по тарифу deepseek-flash с учётом пиковых часов.
