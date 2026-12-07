---
id: TASK-741
kind: task
title: "Доказательство I-2 через закрытие с прогоном"
status: done
revision: 7
createdAt: 2026-12-04T18:22:07.349Z
updatedAt: 2026-12-04T18:43:14.588Z
acceptance:
  - text: "Задача закрыта с resultRuns на кейс i-1-i-2-… и прогон mx9acmyj-ynooc-1, покрывающий I-2-C01…C03."
    done: false
  - text: "Запись init-intake показывает I-2 proven; completion без ошибок."
    done: false
boardId: task-mx9b94hp-0g8v7v
nonScope: ["Не менять кейс и запись анализа руками", "Не перезапускать сервер", "Не трогать другие строки"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-341]
resultEvidence: ["Кейс i-1-i-2-priem-trebovaniya-iz-soobshcheniya-i-avtoarkhiv-cher rev 5: verified, lastVerified mx9bzkgs-brs2k-1, exit 0, 2/2, покрытие I-1-C01…I-2-C03", "Новый прогон записал текущие байты поверхностей: analysis/package.json 620478c6… (0.1.41), project-state 356e143f…, orchestrator a2a519b6…", "Красный mx9bzi5g-mjad9-1 на копии старого дерева — exit 1, fail 2", "analysis 0.1.41 принимает критерий, названный в покрытии кейса"]
resultSummary: "Доказательство автоархива записано свежим измерением: прогон mx9bzkgs-brs2k-1 на текущем дереве (exit 0, 2/2, покрытие I-1-C01…I-2-C03) закрывает I-2 штатным путём. Прежний прогон не годился по делу — он измерял другие байты поверхности."
role: BACKEND
---

Закрыть требование I-2 обычным путём: задача создана с привязкой к I-2, поэтому её закрытие с результатами измерения запишет доказательство в трассировку. Работы в коде нет.

1. `case_get` кейса `i-1-i-2-priem-trebovaniya-iz-soobshcheniya-i-avtoarkhiv-cher` — проверь, что `lastVerified.runId` = `mx9acmyj-ynooc-1` и покрытие включает I-2-C01…C03.
2. Переведи эту задачу в review (`task_update` с summary/evidence и human) и закрой `task_close` с `resultRuns [{caseId, runId: "mx9acmyj-ynooc-1", coveredCriterionIds: ["I-2-C01","I-2-C02","I-2-C03"]}]`.
3. `analysis_read init-intake` — подтверди, что I-2 стал proven и completion без ошибок.
4. Если отказ — верни код и сообщение.

Верни: статус задачи, покрытие, состояние записи (status I-2, completion), коды вызовов.
