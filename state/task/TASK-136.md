---
id: TASK-136
kind: task
title: "Гейт приёмки: задача-автор кейса закрывается своим кейсом"
status: done
revision: 5
createdAt: 2026-12-04T18:12:43.461Z
updatedAt: 2026-12-04T18:18:45.796Z
acceptance:
  - text: "Правило независимости не делает задачи-авторы кейсов неразрешимыми: задача, чей объём — только docs/cases/, закрывается своим измеренным кейсом."
    done: false
  - text: "Для задач, меняющих продуктовые файлы, независимость сохраняется: SELF_AUTHORED/CASE_UNLINKED работают как раньше."
    done: false
  - text: "Тест воспроизводит оба отказа на текущем коде (красный) и проходит после (зелёный); TASK-085 закрыт; taskboard перепакован; make verify зелёный."
    done: false
boardId: task-mx9ax1u5-o1e79b
nonScope: ["Не менять кейс EX-4 и запись требования EX-4", "Не перезапускать сервер и не трогать установленный профиль", "Не менять правило для продуктовых задач"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [EX-4]
resultEvidence: ["plugins/taskboard/test/case-gate-preset.test.mjs: 11/12 old (case-author fails), 12/12 new", "gateForTask EX-4: no flag CASE_UNLINKED; caseAuthorOnly ok:true coverage AC-1..AC-3", "plugins/cc-dsh-taskboard-0.1.125.tgz sha256 084a12ab...; plugins/cc-dsh-test-cases-0.1.59.tgz sha256 3b29a4b4...", "make test ONLY=taskboard 22/22; make verify 22/22"]
resultSummary: "Гейт приёмки исправлен для задачи-автора кейса: caseAuthorOnly по scope docs/cases/ снимает SELF_AUTHORED/CASE_UNLINKED, продуктовые задачи сохраняют независимость. Тест кейс-автора: красный 11/12 на старом taskboard, зелёный 12/12; реальный гейт EX-4: без флага CASE_UNLINKED, с флагом ok:true и покрытие AC-1..AC-3; make test ONLY=taskboard 22/22, make verify 22/22."
role: BACKEND
scope: [plugins/taskboard/taskboard.mjs, plugins/taskboard/package.json, plugins/taskboard/test/, plugins/cc-dsh-taskboard-0.1.125.tgz]
---

Убрать тупик для задачей-авторов кейсов: задача, вся работа которой — написать кейс, не может закрыться ни привязанным кейсом (SELF_AUTHORED), ни отвязанным (CASE_UNLINKED). Это настоящий дефект правила, а не частный случай строки.

1. Воспроизведи оба отказа тестом на текущем коде (форма exec как у роли TESTER).
2. Введи узкое правило: если изменённые задачей файлы лежат только под `docs/cases/` (задача-автор кейса), её собственный кейс с зелёным измеренным прогоном, называющим её критерии, принимается; для задач, меняющих продуктовые файлы, независимость доказательства сохраняется без изменений.
3. Тесты: красный на текущем коде (оба отказа), зелёный после (автор кейса закрывается, продуктовая задача по-прежнему отказывает); прежние тесты независимости зелёные.
4. Перепакуй taskboard (0.1.125) и докажи `make verify`.
5. Закрой TASK-085 (`task-mx8r2k7r-uicu28`) с `resultRuns [{caseId: <id кейса EX-4>, runId: "mx9avchr-zjgyx-1", coveredCriterionIds: ["AC-1","AC-2","AC-3"]}]` и подписью `shellResolution by:"backend"`, если гейт её попросит; в причине — что файл `plugins/state-feed/index.mjs` байт-в-байт равен HEAD.

Верни: где был дефект, новое правило одним абзацем, выводы тестов до/после, версию и sha архива, статус TASK-085, что не проверено.
