---
id: TASK-460
kind: task
title: "H02/H07 — добавить H07 в трассировку требований"
status: done
revision: 6
createdAt: 2026-12-16T15:14:55.833Z
updatedAt: 2026-12-16T15:17:03.301Z
acceptance:
  - text: "analysis_upsert прошёл без ошибок, запись ready, check без ошибок; шесть строк trace содержат task-mxq9u54e-8ycncz."
    done: false
  - text: "Требования, решения и существующие связи не изменились."
    done: false
boardId: task-mxq9ue5p-gchmlo
chore: true
choreReason: "Служебная трассировка уже зарегистрированной задачи H07 после H02; не реализация требования."
nonScope: ["Не менять требования, критерии, основания, решения, другие строки trace и state/", "Не запускать H07, не менять статусы задач, не трогать код/плагины/профиль/харнесс :3080"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
resultEvidence: ["analysis_upsert expectedRev 34 → ok true, check.ok true, errors 0, warnings 0; rev 35", "analysis_read trace: шесть требований содержат task-mxq9u54e-8ycncz; связи H01, H02, H10 сохранены"]
resultSummary: "H07 (task-mxq9u54e-8ycncz) добавлена в трассировку R-H07, R-H11, R-H18, R-H19, R-H21, R-H23; запись анализа rev 35, status ready, check без ошибок; требования, решения и существующие связи сохранены."
role: ARCHITECT
scope: ["docs/analysis/harness-evolution.json — только добавление task-mxq9u54e-8ycncz в trace[].tasks для R-H07, R-H11, R-H18, R-H19, R-H21, R-H23"]
---

Задача H07 (task-mxq9u54e-8ycncz) зарегистрирована на доске с reqIds R-H07, R-H11, R-H18, R-H19, R-H21, R-H23, но task_create не добавил её в трассировку записи анализа. Добавь task-mxq9u54e-8ycncz с ролью UX/UI, моментом сейчас и пустым evidence в trace этих шести требований в docs/analysis/harness-evolution.json через analysis_upsert (expectedRev текущий), не меняя больше ничего: ни требования R-H01–R-H25, ни критерии, ни основания, ни решения, ни другие задачи. Запись должна остаться ready, check без ошибок. Верни новый rev и подтверждение строк трассировки. Не запускай H07 и не меняй статусы задач.
