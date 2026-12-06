---
id: TASK-804
kind: task
title: "Метрики двух прогонов из журналов сессий"
status: done
revision: 4
createdAt: 2026-12-05T20:16:37.539Z
updatedAt: 2026-12-05T20:25:03.832Z
boardId: task-mxaurog0-d1r4co
chore: true
choreReason: "Пункт 4 ревью требует сравнить объём прочитанного контекста и время до приёмки двух прогонов; эти числа есть только в журналах сессий."
nonScope: ["Копии .tmp/exp/base-a|b — не менять", "Исходное дерево, state/, сервер и профиль"]
owner:
  kind: agent
  label: CONTEXT
  sessionId: 8f3b8c4b-b416-444f-aed5-6a5c4f260377
preset: gatherer
resultEvidence: [".tmp/exp/metrics.json — валидный JSON с записями A и B и полями steps, toolCalls, promptTokens, completionTokens, wallSeconds", "A: 10/9/1 208 144/6 780/89.1; B: 35/34/995 881/20 688/245.6; B/A: шаги 3.5×, вызовы 3.8×, время 2.8×, completion 3.1×, prompt 82.4%", "Журналы прочитаны покадрово навыком read-dsh-session-log: A — ход 5 сессии ec9eef04, B — ход 1 сессии 54d37775"]
resultSummary: "Метрики извлечены: обычный бриф A стоил 10 шагов и 89.1 с, бриф с правилом B — 35 шагов и 245.6 с при том же результате; файл .tmp/exp/metrics.json создан из чисел CONTEXT-отчёта."
role: CONTEXT
scope: [.tmp/exp/metrics.json]
sessions:
  - sessionId: 8f3b8c4b-b416-444f-aed5-6a5c4f260377
    label: CONTEXT
    role: CONTEXT
    status: sleeping
---

Извлечь из журналов двух сессий замера (A — обычный бриф, B — бриф с коротким правилом) числа стоимости: шаги модели, вызовы инструментов, токены и время; сравнить и назвать, что они показывают.
