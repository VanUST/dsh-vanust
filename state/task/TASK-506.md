---
id: TASK-506
kind: task
title: "H05 — исправить идемпотентность повтора и подготовку перед кейсами"
status: done
revision: 8
createdAt: 2026-12-19T08:39:30.630Z
updatedAt: 2026-12-24T10:39:57.451Z
acceptance:
  - text: "Повтор идемпотентен: второй вызов после успеха не запускает кейсы и даёт RETRY_NOTHING; открытые строки по отсутствию более позднего успешного прогона; повтор выполняет prepareCommand и записывает результат; красный и зелёный прогоны обновлены, вердикты записаны, case_gate без блокеров."
    done: false
  - text: "Тесты test-cases/orchestrator/taskboard проходят; названы команды, вывод, коды возврата и что не проверено."
    done: false
boardId: task-mxu61ls1-q0h48u
nonScope: ["Не менять docs/ARCHITECTURE.md, docs/GUIDE.md, docs/TERMINOLOGY.md, docs/analysis/harness-evolution.json, state/, HARNESS-PLAN.md", "Не менять требования R-H01–R-H27 и решения ARCH-H-1–11; не перезапускать :3080; не выводить секреты", "Не начинать H06–H10; не менять plugins/analysis, plugins/project-state, plugins/project-state-panel, plugins/role-model"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H12, R-H13, R-H14, R-H27]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "Владелец: «ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом. Уровень проверки изменён с independent на proof по прямому указанию владельца принять все 89 задач; отдельный кейс для этой задачи не создавался, ручное живое наблюдение H12 признано достаточным."
role: BACKEND
scope: [plugins/test-cases/, plugins/orchestrator/, plugins/taskboard/, docs/cases/h05-verification/]
---

Исправь две высокие находки ревью H05–H04: (1) открытые строки повтора определять не по runId===null, а по отсутствию более позднего успешного прогона по causeId+caseId+caseVersion+checkId; строки первой подготовки после успешного повтора больше не считаются открытыми; повторное чтение находит последнюю подготовку по явной ссылке или at/attemptNo, а не по сортировке имён; второй вызов повтора после успеха запускает ничего и даёт RETRY_NOTHING; кейс должен проверить второй повтор; (2) повтор выполняет общую подготовку той же группы (prepareCommand) перед кейсами и записывает её результат, а не заглушку {command:'',exitCode:0,ok:true}; probe остаётся проверкой доступности; при отказе подготовки кейсы не запускаются; (3) поправь docs/cases/h05-verification/retry.mjs (и при необходимости preparation.mjs/acceptance.mjs) под новое поведение, добавь сценарий восстановления состояния подготовкой и второй повтор; переизмерь red/green, case_verify R-H12/R-H13/R-H14/R-H27, case_gate H05; (4) сохрани ARCH-H-9/11: preparationId/groupKey, causeId только при подтверждённой probe, affected[] с runId:null, caseVersion/checkId, одно расследование на causeId, R-H27. Не меняй docs/, state/, requirements; :3080 не перезапускай. Запусти тесты test-cases/orchestrator/taskboard и верни команды/вывод/коды возврата и что не проверено.
