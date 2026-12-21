---
id: TASK-448
kind: task
title: "H01/H10 — добавить H10 в трассировку R-H01 и R-H21"
status: done
revision: 6
createdAt: 2026-12-16T14:41:01.436Z
updatedAt: 2026-12-16T14:49:17.028Z
acceptance:
  - text: "analysis_upsert прошёл без ошибок, запись ready, check без ошибок; R-H01 и R-H21 в trace содержат task-mxq8frcr-55pmg2."
    done: false
  - text: "Ни одно требование, критерий, основание, решение и существующая связь task-mxq74937-725mb1 не изменились."
    done: false
boardId: task-mxq8mt7p-yprjw1
chore: true
choreReason: "Нужно добавить уже зарегистрированную задачу H10 в трассировку двух требований после решения архитектора; это служебная связь, не реализация требования."
nonScope: ["Не менять требования R-H01–R-H25, критерии, основания, решения, другие строки trace и state/", "Не запускать H10, не менять статусы задач, не трогать код/плагины/профиль/харнесс :3080"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
resultEvidence: ["analysis_read harness-evolution rev 31: trace R-H01 и R-H21 содержат task-mxq74937-725mb1 и task-mxq8frcr-55pmg2", "analysis_upsert expectedRev 30 → ok true, check.ok true, errors 0, warnings 0"]
resultSummary: "H10 (task-mxq8frcr-55pmg2) добавлена в трассировку R-H01 и R-H21; запись анализа rev 31, status ready, check ok, ошибок нет; требования, решения и связь H01 не изменены."
role: ARCHITECT
scope: ["docs/analysis/harness-evolution.json — только добавление task-mxq8frcr-55pmg2 в trace[].tasks для R-H01 и R-H21"]
---

По решению архитектора задача H10 (task-mxq8frcr-55pmg2) зарегистрирована на доске с reqIds R-H01 и R-H21, но task_create не добавил её в трассировку записи анализа. Добавь задачу task-mxq8frcr-55pmg2 с ролью ARCHITECT, моментом сейчас и пустым evidence в trace R-H01 и R-H21 в docs/analysis/harness-evolution.json через analysis_upsert (expectedRev 30), не меняя больше ничего: ни требования R-H01–R-H25, ни критерии, ни основания, ни решения, ни существующие задачи. Убедись, что запись осталась ready и check без ошибок; верни новый rev и подтверждение строк трассировки. Не запускай H10 и не меняй статусы задач.
