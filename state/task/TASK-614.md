---
id: TASK-614
kind: task
title: "B4-CASES Кейсы приёмки B4: экспорт, проекция панели, замок"
status: done
revision: 6
createdAt: 2026-12-02T16:49:14.521Z
updatedAt: 2026-12-02T17:24:49.768Z
boardId: task-mx6d21fm-qcd75z
chore: true
choreReason: "Независимый кейс приёмки для B4 нужен до исправления: без него «производные файлы снова сходятся» проверял бы автор исправления."
nonScope: ["Продуктовый код (plugins/) не менять — это B4", "Кейсы B1 и их тесты не трогать", "Живой .dsh/taskboard.json и живой сервер не трогать"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_list tag b4: 4 кейса, all automated, authorPreset tester, linkedTaskId task-mx6c55yv-xahiw6, reqId REQ-004", "Красные прогоны на копии текущего дерева до B4 (/tmp/b4-wrong-product, синтетический head f14de16e08f0): AC-1 mx6d7m7n-fubor-1, AC-2 mx6d7p09-9qhoa-1, AC-3 mx6d7tnq-9gy9n-1, AC-4 mx6d837w-gioel-1 — все exit 1, redSource wrong-product", "Цитаты: AC-1 «the confirmed row is missing … (export 5 rows, journal 6)»; AC-2 «projection 1, journal 5 … still a timer window»; AC-3 «timed out after 10000 ms waiting for the lock»; AC-4 «the export reproduction still reports REPRODUCED»", "tests/b4/ac1-export-after-size.test.mjs, ac2-panel-projection-after-restart.test.mjs, ac3-lock-after-crash.test.mjs, ac4-both-c1-repros.test.mjs, harness.mjs — копия в mkdtemp, живые .dsh/* и state/ не тронуты"]
resultSummary: "Четыре кейса приёмки B4 записаны и измерены красным на копии текущего дерева до исправления: строка после 512 КиБ не попадает в экспорт и гейт кейсов отказывает; проекция панели после обрыва и перезапуска короче журнала; новый писатель после обрыва владельца замка ждёт 10 360 мс и падает; оба воспроизведения C1 всё ещё воспроизводятся. Все exit 1, redSource wrong-product. Зелёный не измерялся и не заявлялся."
role: TESTER
scope: [tests/b4/, docs/cases/]
steps: ["Прочитать F1/F2/F3 и воспроизведения C1", "Кейс A: экспорт после 512 КиБ и гейт кейсов", "Кейс B: проекция панели после обрыва и перезапуска", "Кейс C: замок после обрыва", "Кейс D: оба воспроизведения C1", "Измерить четыре красных прогона и записать кейсы"]
stepsDone: 0
---

Написать и измерить красные кейсы приёмки для B4 (task-mx6c55yv-xahiw6) по находкам C1, до исправления.

Источник: reports/c1/README.md (F1, F2, F3) и scripts там же — `reports/c1/repro-export-loss.mjs`, `reports/c1/repro-panel-projection.mjs`, `flood-writer.mjs`, `one-write.mjs`. Критерии B4: AC-1..AC-4 в задаче B4.

Сценарии (четыре кейса):
A (AC-1). Экспорт доски содержит каждую подтверждённую строку независимо от размера: заполнители доводят экспорт за 512 КиБ, следующая созданная строка обязана быть в экспорте, и гейт кейсов (`plugins/test-cases/bin/cases.mjs`) должен видеть полную доску.
B (AC-2). Проекция панели `.dsh/taskboard.rows.json` после обрыва процесса и перезапуска содержит столько же строк, сколько журнал; окна таймера больше нет.
C (AC-3). После обрыва процесса новый писатель не ждёт 10 секунд и не падает: замок освобождается или забирается сразу по признаку мёртвого владельца.
D (AC-4). Оба воспроизведения C1 перестают воспроизводиться на одноразовой копии.

Как писать: тесты на `node:test` в `tests/b4/`, каждый на одноразовой копии дерева (`git archive HEAD` в mkdtemp), живые `.dsh/*` и `state/` не использовать. Можно переиспользовать скрипты `reports/c1/*.mjs` как драйверы, но кейс должен быть автоматическим и воспроизводимым.

Измерь красный на текущем дереве (до исправления): все четыре обязаны воспроизвести дефект (exit 1). Запиши каждый кейс через `case_record`: automated:true, testPath, runCommand, criterionId AC-1..AC-4, linkedTaskId `task-mx6c55yv-xahiw6`, reqId REQ-004, kind regression, tags `b4`, realism — «воспроизведения C1 на копии прошлой версии, путь доски и панели», realismReviewedBy `orchestrator`, oracle — «подтверждённое ARCH-STATUS-1/CT-RESTORE и воспроизведение C1», failsWhen и trigger — публичный путь записи доски.

Ответ: четыре красных прогона с id кейсов, командами и цитатами падения; отдельной строкой — что в исправлении должно поменяться, чтобы кейс стал зелёным.
