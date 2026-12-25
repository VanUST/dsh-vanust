---
id: TASK-640
kind: task
title: "R-H59/TESTER — независимый кейс пересчёта ограничений tool-families"
status: done
revision: 7
createdAt: 2026-12-22T12:38:28.758Z
updatedAt: 2026-12-24T10:26:17.720Z
acceptance:
  - text: "Названы red/green runId, коммит red, вывод/коды, case status/revision и что не проверено."
    done: false
boardId: task-mxyowcsn-7xiq0r
nonScope: ["Не менять продукт, profile, state, docs (кроме docs/cases/), analysis и :3080; не выводить секреты", "Не создавать искусственную поломку; red только на реальной прошлой версии"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqId: R-H59
reqIds: [R-H59]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "STATE: 89 unclosed (open 2, review 86, active 1)"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: TESTER
scope: [docs/cases/h15-tool-families/, docs/cases/]
---

По требованию R-H59 (AC-1: при появлении новых инструментов ограничение сессии пересчитывается, инструменты вне allow не попадают в набор и запрос к модели; AC-2: сессия без project.godot и без allow на mcp__godot__* не получает Godot-инструменты и не может вызвать живой редактор; AC-3: исправление в пересчёте tool-families, тесты/кейс подтверждают, PTC сохраняет поведение) написать независимый исполняемый кейс в docs/cases/h15-tool-families/fingerprint.mjs. Драйвер должен проверять поведение: после применения ограничения регистрируется/становится видимым новый инструмент вне allow → на следующем применении ограничение пересчитывается, новый инструмент запрещён, старый запрет снят; сессия без строки политики (PTC) не ограничивается. Опираться на реальный код tool-families/тестовый реестр, не подделывать результат. Записать кейс через case_record (reqId R-H59, linkedTaskId task-mxyop93r-hfvtlk, criteria AC-1..AC-3, testPath, runCommand), измерить wrong-product red на прошлой версии (git-база f447a0 или иной доступный коммит до фикса; поведенческий отказ, не импорт), green на текущем дереве; покрыть AC-1,AC-2,AC-3; записать verdict R-H59 на green run. Вернуть runId red/green, коммит red, вывод/коды, case revision/status, что не проверено; временные файлы только /tmp; продукт/profile/state/:3080 не менять.
