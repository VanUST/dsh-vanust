---
id: TASK-066
kind: task
title: "F1 Починить чтение списка задач (несериализуемая строка)"
status: done
revision: 6
createdAt: 2026-12-03T20:12:39.988Z
updatedAt: 2026-12-03T20:14:23.672Z
acceptance:
  - text: "`task_list` возвращает строки: компактная проекция не содержит undefined/NaN и сериализуется"
    done: false
  - text: "дефект воспроизведён на реальной строке до правки (называется поле, которое ломает вывод)"
    done: false
  - text: "регрессионный тест в plugins/taskboard/test ловит несериализуемую строку"
    done: false
  - text: "make test ONLY=taskboard зелёный, make verify зелёный"
    done: false
boardId: task-mx7zrhs1-fr6y9g
chore: true
choreReason: "Работающий продукт: чтение списка задач падает с `value is not lossless JSON`, хотя `task_get` по той же строке отдаёт полный объект — доска не читается."
nonScope: ["Менять формат строки доски", "Сервер не перезапускать"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["Воспроизведение на живом файле доски: `rows 121`, `BAD task-mx530jl3-psd8di .class`, `BAD task-mx63lqbp-bft06o .class` — поле `.class` у старых строк", "После правки тот же обход: `rows 121 bad 0`, exit 0", "Регрессионный тест tests/list-json.test.mjs: красный до правки (`non-serializable field at row.class`, fail 1, exit 1), зелёный после (pass 1, exit 0)", "make test ONLY=taskboard 21/21, exit 0; make verify exit 0; taskboard 0.1.114 sha256 f3d209da…", "Живой `task_list` останется красным до установки 0.1.114 и перезапуска — правка на диске, работает пока 0.1.113"]
resultSummary: "Причина найдена и устранена: компактная строка списка копировала `class` как `task.class`, а у строк, созданных до появления класса, поля нет — в JSON попадал `undefined`, и сериализатор отказывал всему списку. Теперь используется существующая нормализация `classOf` (старое читается как `committed`). Воспроизведено на живом файле доски (121 строка, три BAD по `.class`), после правки bad 0; регрессионный тест падает до правки и проходит после."
role: BACKEND
scope: [plugins/taskboard/]
---

Починить чтение списка задач: `task_list` падает с `value is not lossless JSON` на работающем составе (taskboard 0.1.113), при этом `task_get` по строке `task-mx7zjrz8-yknp0z` отдаёт полный объект. Значит ломается компактная проекция строки (list), а не данные.

1. Воспроизвести: `task_list` в работающем сервере; найти конкретное поле компактной строки, которое даёт `undefined` (не сериализуется) — например отсутствующее у старых строк или вычисляемое.
2. Починить так, чтобы список сериализовался для строк любого возраста, включая строки без `checkpoint`/`break`/`steps`.
3. Добавить регрессионный тест в `plugins/taskboard/test/`, который падает на несериализуемой строке.
4. Проверить `make test ONLY=taskboard` и `make verify`.

Ответ: какое поле ломало вывод, что изменено, прогоны. Верни сводку в задачу.
