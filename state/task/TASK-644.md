---
id: TASK-644
kind: task
title: "CPU — найти код, читающий все файлы каталога в :3080"
status: done
revision: 9
createdAt: 2026-12-22T13:06:20.437Z
updatedAt: 2026-12-24T10:30:28.914Z
acceptance:
  - text: "Названы кандидаты с file:line, триггеры и способ проверки; названо что не найдено."
    done: false
boardId: task-mxypwahs-16w6gf
nonScope: ["Не менять файлы и :3080; не выводить секреты", "Не считать гипотезу причиной без пути кода и триггера"]
owner:
  kind: agent
  label: CONTEXT
  sessionId: 39fce160-128f-473e-89b9-358359cade5a
preset: gatherer
reqId: R-H57
reqIds: [R-H57]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: CONTEXT
sessions:
  - sessionId: 39fce160-128f-473e-89b9-358359cade5a
    label: CONTEXT
    role: CONTEXT
    status: sleeping
    createdAt: 2026-12-21T16:44:50.328Z
---

Найти в установленной сборке :3080 (пакеты /home/iustimov/.npm/node/lib/node_modules/@deepseek-ai/dsh и плагины /home/iustimov/.npm/dsh/profiles/web/node_modules, а также плагины проекта) код, который в процессе Node может обходить каталог и читать содержимое каждого файла (в лексическом порядке), в частности большие .pth. Замер: 11 файлов detector/models прочитаны по одному разу в лексическом порядке за 9 с главным потоком PID 6151; вызовов инструментов с .pth в журналах нет; workspace-changes/git add, read-head сайдбара и медиа-маршрут исключены; outline и diff по clean-файлам не вызывались. Проверить: индексаторы/поиск по содержимому, watcher/хеширование, upload/preview/attach, мобильную синхронизацию, file card/вложения, авто-обзор, плагины, читающие весь каталог. Назвать конкретные функции и file:line, триггеры (UI-запрос, watcher, таймер), как проверить в живом процессе без остановки :3080; не менять файлы.
