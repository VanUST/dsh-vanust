---
id: TASK-105
kind: task
title: "Сделать проверку отказа до запуска настоящей и перемерить кейс B11"
status: cancelled
revision: 5
createdAt: 2026-12-04T16:19:48.154Z
updatedAt: 2026-12-04T16:23:38.729Z
boardId: task-mx96vuh9-iefri8
nonScope: ["Не править продуктовый код, архивы и записи анализа", "Не менять другие проверки и фикстуры драйвера", "Не устанавливать архивы и не перезапускать сервер", "Не закрывать задачи"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-015]
role: TESTER
scope: [docs/cases/drivers/t-live-b11.mjs, docs/cases/runs/, docs/cases/matritsa-pokrytiya-trebovanie-bez-keysa-nerazreshimye-ssylki.json]
---

Сделать проверку «отказ до запуска не заменяет прогон» в драйвере `docs/cases/drivers/t-live-b11.mjs` настоящей и перемерить кейс TEST-065 на новых байтах драйвера.

Сейчас проверка вакуумна: `docs/cases/drivers/t-live-b11.mjs:397–399` читает файл фикстуры, который драйвер сам написал (`:151`), и утверждает отсутствие идентификатора `b11-prerun-refused`, которого там никогда нет; продукт такой отказ в `runs[]` не пишет. Между тем фильтр `lastRunOf` (`plugins/project-state/lib/coverage.mjs:165–174`) пропускает записи `mode: 'refused'`, `refused: true`, `started: false` — именно он реализует пункт критерия C03.

Шаги:
1. Добавить фикстуру, у которой последний сохранённый прогон — отказ до запуска, а перед ним настоящий зелёный: например `b11-prerun-refused` с `runs: [{runId:'b11-prerun-real', mode:'green', passed:true, exitCode:0, testHash:…, surfaceFiles:…}, {runId:'b11-prerun-refused', mode:'refused', refused:true}]` на существующей паре (W-2).
2. Заменить проверку: строка матрицы этой фикстуры должна показывать `b11-prerun-real` и состояние пройденного прогона, а не `b11-prerun-refused`. Проверка должна падать, если фильтр убрать.
3. Если это дёшево (≤5 минут) — показать, что проверка ловит поломку: одноразовая копия извлечённого ядра без фильтра, прогон драйвера на ней, красная строка. Если дорого — назвать прямо, что способность проверки падать не измерена.
4. Перемерить кейс: красный на `/tmp/b11-wrong-product` без `CASE_NEGATIVE_CONTROL` (ожидается exit 1 по отсутствию матрицы) и зелёный на рабочем дереве (ожидается exit 0, все C01–C04). Оба — `case_run` с `taskId: task-mx8umwpl-gcqwpz`; expectedRevision — из `case_get`.
5. Сообщить новый SHA-256 драйвера, число проверок, id обоих прогонов, состояние кейса, и что не проверено.

Верни сводку в задачу. Ничего не закрывай.
