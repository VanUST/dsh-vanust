---
id: TASK-959
kind: task
title: "Прочитать без клиента три состояния двух возможностей"
status: done
revision: 6
createdAt: 2026-12-08T13:14:17.033Z
updatedAt: 2026-12-08T13:32:12.905Z
acceptance:
  - text: "Для каждого из трёх состояний назван факт (недоступный материал, потерянное покрытие, неизвестная сборка) и место, где он читается без клиента, с file:line."
    done: false
  - text: "Названо, чего в записи/проекции нет и что видно только в панели."
    done: false
  - text: "Файлы, записи, state/ и :3080 не изменены."
    done: false
boardId: task-mxeq0nq7-u33shj
nonScope: ["Не менять файлы, записи, state/ и :3080; не запускать продукт; не писать кейсы."]
owner:
  kind: agent
  label: CONTEXT
preset: gatherer
reqIds: [R-1, R-2]
resultEvidence: ["Отчёт CONTEXT: coverage.json несёт fingerprint unknown (2/3 состояний читаются), критерий — unverified в записи, но строка verified; материал прогона не виден нигде, только runs[].artifacts в кейсе", "plugins/project-state/lib/coverage.mjs:240-259, :345-349; plugins/analysis/store.mjs:2184-2196; .gitignore:59"]
resultSummary: "Чтение без клиента: неизвестная сборка читается (fingerprint unknown), изменённый критерий виден частично (запись unverified, строка verified — статус кейса), недоступный материал прогона не несёт никто: ни запись, ни проекция, только runs[].artifacts в кейсе, и он не перепроверяется."
role: CONTEXT
---

Прочитать без клиента три состояния двух возможностей (R-1, R-2): недоступный материал прогона, изменённый критерий, отсутствие сведений о сборке. Для каждого назвать, что несёт запись анализа и строка coverage.json, что читается как «не измерено»/«недоступно», и чего в них нет, с file:line. Ответ — отчёт, не правка.
