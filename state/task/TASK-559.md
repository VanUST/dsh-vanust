---
id: TASK-559
kind: task
title: "Записать требования владельца по Qwen-моделям, усилию и фолбэку Astra↔Qwen"
status: done
revision: 9
createdAt: 2026-12-21T11:02:53.661Z
updatedAt: 2026-12-24T10:30:20.455Z
acceptance:
  - text: "R-H48–R-H50 записаны с owner-цитатами, capability и acceptance; запись ready/check ok; история сохранена; названо что не проверено."
    done: false
boardId: task-mxx61q99-su7t92
chore: true
choreReason: "Запись новых требований владельца в Analysis Record перед реализацией."
nonScope: ["Не менять код, профиль, планы, state, :3080", "Не переписывать старые требования и историю"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: BACKEND
scope: [docs/analysis/harness-evolution.json]
---

Записать в docs/analysis/harness-evolution.json три требования владельца с дословными цитатами: R-H48 «Выбор остальных Qwen-моделей» (все доступные в Qwen Plus модели видны в выборе DSH); R-H49 «Бюджет рассуждений Qwen» (в интерфейсе есть выбор усилия рассуждения, по умолчанию high); R-H50 «Фолбэк Astra↔Qwen4-Max с раздельными сессиями» (при недоступности модели Astra используется qwen4-max на high, создаётся новая сессия Qwen; контексты сессий Astra и Qwen никогда не пересекаются; обратное переключение при недоступности Qwen создаёт новую сессию Astra). Укажи capability, acceptance (3–4 проверяемых критерия), source owner с цитатой владельца, свяжи с H04/H07 (или пометь planned), сохрани fingerprint/history; проверь analysis_read/meta. Не менять плагины/профиль/state/:3080.
