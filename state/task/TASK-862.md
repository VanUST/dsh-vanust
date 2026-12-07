---
id: TASK-862
kind: task
title: "Бейдж панели: счётчики вместо 463 КБ index.json каждые 5 секунд"
status: done
revision: 5
createdAt: 2026-12-06T18:50:43.691Z
updatedAt: 2026-12-06T18:57:17.678Z
boardId: task-mxc75g12-y1n67g
nonScope: ["plugins/project-state-panel/ остаётся только чтением проекции; новых записей нет", "index.json и его схему не менять", "Доска (plugins/taskboard/) — отдельная задача", "Живой сервер 3080 не трогать"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 74c466ec-6898-4075-94f6-4ebf7cc55a9f
preset: backend
reqIds: [REQ-351]
resultEvidence: ["Реальный бейдж: READS [{state/views/counters.json, 236 B, 0.3 ms}], AFTER_ONE_TICK — только counters.json, EXIT=0", "Файла нет: один read index.json (460 376 B), следующий тик — только counters.json, числа те же, EXIT=0", "counters.json 236 B против index.json 460 376 B (было ~331 МБ/час на чат, стало ~170 КБ/час)", "node --test \"plugins/project-state/test/*.test.mjs\" → 76/76, EXIT=0; node --test \"plugins/project-state-panel/test/*.test.mjs\" → 59/59, EXIT=0", "Тесты умеют падать: без counters.json в renderViews — 5 fail; тик по INDEX_PATH — 4 fail"]
resultSummary: "Бейдж в шапке сессии больше не читает index.json: ядро пишет state/views/counters.json (236 Б против 460 376 Б) в том же проходе из того же объекта индекса; бейдж опрашивает его каждые 5 секунд — с ~331 МБ/час на чат до ~170 КБ/час. Без файла — один read index.json и дальше только counters.json; битый файл или чужая схема — «Counts unavailable», не нули. Тесты: ядро 76/76, панель 59/59."
role: BACKEND
scope: [plugins/project-state/lib/, plugins/project-state-panel/]
sessions:
  - sessionId: 74c466ec-6898-4075-94f6-4ebf7cc55a9f
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Убрать постоянный налог: бейдж панели состояния читает 463 КБ index.json каждые 5 секунд на каждом открытом чате.

Сделай:
1. В ядре (plugins/project-state/lib/views.mjs) добавь компактную проекцию state/views/counters.json (schemaVersion 1, generatedAt): числа, которые нужны бейджу и не требуют полного index.json — незакрытые задачи, активные задачи, живые субагенты, долг (count и, если есть, oldest), требования по статусам (unverified/proven/violated/deferred), drift (status, count), lastSeq. Те же числа, что в index.json: считать их из той же модели, не второй раз. Файл должен попасть в .hashes.json и verify().
2. Бейдж (plugins/project-state-panel/client.js) читает counters.json вместо index.json; таймер 5000 мс остаётся. Если файла нет (старая сборка) — прочитать index.json один раз и больше не читать, либо показать «не измерено»; не падать.
3. Тесты: в plugins/project-state/test/ проверка, что counters.json пишется и его числа равны числам index.json на тех же данных; в plugins/project-state-panel/test/ проверка, что бейдж читает counters.json и не читает index.json (или читает один раз при отсутствии файла).
4. Прогони node --test \"plugins/project-state/test/*.test.mjs\" и node --test \"plugins/project-state-panel/test/*.test.mjs\", приведи вывод и коды возврата. Отдельно назови размер counters.json на реальных данных.
