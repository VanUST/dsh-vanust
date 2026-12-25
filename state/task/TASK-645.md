---
id: TASK-645
kind: task
title: "R-H58/TESTER — независимый кейс кеша корпуса и прямого stat сессии"
status: done
revision: 7
createdAt: 2026-12-22T13:20:50.175Z
updatedAt: 2026-12-24T10:26:40.616Z
acceptance:
  - text: "Названы red/green runId, вывод/коды, case revision/status и что не проверено."
    done: false
boardId: task-mxyqewh7-0ilnht
nonScope: ["Не менять продукт, установленное ядро DSH, profile, state, docs (кроме docs/cases/), analysis и :3080; не выводить секреты", "Не создавать искусственную поломку в продукте; red на реальной прошлой реализации"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqId: R-H58
reqIds: [R-H58]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "STATE: 89 unclosed (open 2, review 86, active 1)"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: TESTER
scope: [docs/cases/h16-session-corpus/, docs/cases/]
---

По требованию R-H58 (AC-1: архитектор провёл ревью и предложил решение; AC-2: решение выполнено, время загрузки чата и состояния снижено, подтверждено замером до/после и кейсом; AC-3: живая проверка на отдельном инстансе, :3080 не останавливается, регрессии проверены) написать независимый исполняемый кейс в docs/cases/h16-session-corpus/load.mjs для шага 1 реализации TASK-641. Драйвер должен проверять поведение SessionQueryEngine/SessionCorpus на временном корпусе: load одной сессии вызывает persistence.stat и не вызывает полный persistence.list; listSessions кеширует листинг и инвалидируется на session/created/session/event; новая сессия видна сразу; числа вызовов/время. Wrong-product red измерить на копии установленного пакета dsh-session-query с возвращённой старой реализацией load через list (или на доступной прошлой версии пакета; это реальная прошлая реализация, не искусственная поломка в продукте), green на текущем установленном пакете. Записать кейс через case_record (reqId R-H58, linkedTaskId task-mxyowoxz-1h6rws, criteria AC-1..AC-3, testPath, runCommand), измерить red/green, coveredCriterionIds AC-1..AC-3, записать verdict R-H58. Вернуть runId red/green, вывод/коды, case revision/status, что не проверено; временные файлы только /tmp; продукт/profile/state/:3080 не менять; :3080 не останавливать.
