---
id: TASK-008
kind: task
title: "B2 Отпечаток загруженной сборки и честное расхождение"
status: done
revision: 28
createdAt: 2026-12-02T16:06:37.016Z
updatedAt: 2026-12-02T20:36:28.577Z
boardId: task-mx6bj828-katk9u
nonScope: ["Панель: подключение и заголовок — задача B3", "Статусы требований, доказательство и долг — задача B1", "Потеря строк доски — C1 и B4", "Вторая форма запуска субагента и новые внешние зависимости"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-003]
resultEvidence: ["state/events.jsonl seq 377 — {op:start, profileHash 3b27d88a…, plugins: 29 записей, pluginsSource: \"launcher\", pid 184855}", "state/views/index.json — drift.status \"in-sync\", count 0, unmeasured []; snapshot.md — «- DRIFT: in-sync (0 changes)»", "Кейс zhivoy-start-neset-izmerennyy-sostav-proektsiya-in-sync: red mx6l2tb9 на копии с seq 333 (plugins null), green mx6l3el0-k6x0u-1 на живом состоянии (plugins 29, in-sync 1, count 0)", "reports/t-live/README.md — таблица проверок и вердикт по B2; kit-update --check --json → drift null, applied []"]
resultSummary: "B2 доказана на живой сборке: событие старта seq 377 несёт 29 версий плагинов с pluginsSource \\\"launcher\\\", отпечаток профиля совпадает с установкой, проекция даёт drift in-sync (0 changes). Красный на прошлом состоянии (seq 333, plugins null, unknown) зафиксирован прогоном на копии. Состав больше не берётся из процесса: его измеряет запускатор, а неизмеренное честно остаётся неизвестностью."
role: BACKEND
scope: [scripts/kit-update.mjs, scripts/dsh-wrapper.sh, plugins/project-state/lib/core.mjs, plugins/project-state/lib/views.mjs, plugins/state-feed/, tests/b2/]
steps: ["Событие старта с отпечатком в журнале", "Сопоставимые данные установщика в .dsh-kit-state.json", "Расчёт drift в проекции: in-sync/behind/unknown без нуля вместо неизвестного", "Сообщение в ленте один раз на изменение результата", "Проверка на одноразовом развёртывании: изменение установки без перезапуска даёт ожидаемое N, перезапуск с тем же составом — 0", "make test и форма index.json не ломает текущую панель"]
stepsDone: 0
---

Реализовать ARCH-DRIFT-1: сервер сообщает, на какой сборке он работает, а проекция показывает, насколько установка отстала.

Объём:
1. При готовности сервера ядро состояния пишет в `state/events.jsonl` событие старта `{profileHash, plugins, startedAt}` — хэш фактически загруженного профиля, версии фактически загруженных плагинов, время UTC. Событие относится к конкретному запуску; последнее событие другого процесса или машины не становится текущим.
2. Установщик пишет сопоставимые данные в существующий `.dsh-kit-state.json` (поля уже есть: profile{}, plugins{}, harness; добавить отпечаток профиля, если его нет).
3. Проекция сравнивает: `drift {status: in-sync|behind|unknown, count, changes, running, installed}`. `count` = 1 за несовпадающий профиль + 1 за каждый добавленный, удалённый или изменивший версию плагин; время не сравнивается; без сопоставимых данных `unknown` и `count: null`, а не ноль.
4. Панель читает готовое значение и ничего не пересчитывает; лента состояния сообщает изменение результата один раз.
5. Если загрузчик не отдаёт фактически применённые слои профиля и версии плагинов — это `unknown`, а не хэш файлов на диске. Не выдавать желаемое за измеренное.

Ограничения: не менять форму и смысл `debt.*` и данных B1; не вводить второй путь генерации проекций; не менять панель (B3); не менять существующий шов запуска субагентов; без новых зависимостей. index.json должен оставаться читаемым текущей панелью (она строго проверяет форму — `plugins/project-state-panel/client.js:1207-1212`).
