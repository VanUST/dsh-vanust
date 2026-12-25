---
id: TASK-602
kind: task
title: "CONTEXT — почему медленно загружаются чаты и клиентская часть панели состояния"
status: cancelled
revision: 5
createdAt: 2026-12-21T16:44:11.761Z
updatedAt: 2026-12-22T13:22:23.084Z
acceptance:
  - text: "Отчёт с file:line о путях загрузки чата и панели, объёмах данных, вероятных причинах задержки по приоритету, владельцах и точке исправления; файлы не изменены."
    done: false
boardId: task-mxxi8kpc-g7zio5
chore: true
choreReason: "Диагностика жалобы владельца на экстремально долгую загрузку чатов и клиентской части панели состояния; только чтение."
nonScope: ["Не менять файлы, state, профиль и плагины; не перезапускать :3080; не выводить секреты"]
owner:
  kind: agent
  label: CONTEXT
preset: gatherer
role: CONTEXT
scope: [plugins/project-state-panel/, plugins/project-state/, plugins/state-feed/, plugins/taskboard/, plugins/analysis/, plugins/test-cases/, state/]
---

Разобраться, почему экстремально долго загружаются чаты и клиентская часть плагина состояния проекта (project-state-panel) в dsh-kit. Только чтение и анализ кода; ничего не менять и не перезапускать. Найди и опиши с file:line: 1) путь загрузки чата в GUI/хосте и где в него вмешиваются плагины кита — project-state-panel, state-feed, taskboard, analysis, test-cases, designmap, presentation; что выполняется на старте/первом запросе чата и что блокирует отрисовку; 2) как клиентская часть project-state-panel (plugins/project-state-panel/client.js, src/page.mjs, сборка) загружается, её размер, какие запросы/проекции она тянет при старте и при открытии панели; 3) серверные пути, которые читают или пересчитывают state/views, state/events.jsonl, state/task/, docs/cases/, — особенно синхронные regenerateViews/read всех файлов на каждый запрос/событие; укажи объёмы (число файлов/строк у state/events.jsonl, state/task, docs/cases) и где нет кэширования/индекса; 4) кто владелец каждого узла и где точка исправления (файл/функция/контракт); 5) что из этого можно измерить (какой запрос/команда/профиль), чтобы подтвердить гипотезу, и что не удалось определить. Опирайся на код и данные в /home/iustimov/dsh-kit и установленную сборку, не пересказывай догадки как факт. Верни компактный отчёт с приоритетом причин и конкретными цитатами file:line.
