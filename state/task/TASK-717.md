---
id: TASK-717
kind: task
title: "B2 — TESTER: независимый кейс принадлежности доказательства"
status: done
revision: 13
createdAt: 2026-12-23T14:17:32.837Z
updatedAt: 2026-12-23T14:30:34.445Z
acceptance:
  - text: "Названы red/green runId, вывод/коды, revision/status, вердикт R-BUG-3, case_gate и что не проверено."
    done: false
boardId: task-my07vqbz-13ibbi
nonScope: ["Не менять продукт, profile, state, analysis и :3080; не выводить секреты", "Не записывать ложный вердикт; временные файлы только в /tmp"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqId: R-BUG-3
reqIds: [R-BUG-3]
resultEvidence: ["green my085i28-2lvg8-1; red my085fzn-gha8o-1", "case_gate ok; proof R-BUG-3"]
resultSummary: "Кейс R-BUG-3 расширен и проходит все шесть пунктов; вердикт записан, R-BUG-3 доказан."
role: TESTER
scope: [docs/cases/h28-b2/, docs/cases/]
---

Написать независимый кейс R-BUG-3 (B2) и измерить red/green: (1) критерий requirementId#AC-n: прогон R-A [AC-1] не покрывает R-B; (2) resultRuns с requirementId атрибутирует прогон только названному требованию; вердикт не требуется на чужие; (3) needs_run освобождает deferred/closed требования; (4) класс задачи считается по changed∩scope, вне области файл не поднимает класс; (5) проверочная задача закрывается своим прогоном без CRITERIA_UNCOVERED; (6) перепривязка кейса к задаче, чей прогон уже измерен (runBy.taskId), сохраняет verified, к чужой — сбрасывает. Проверять реальные сервисы/анализ на временных данных; обратная совместимость старых bare AC-n по case.reqId. Красный — на прошлой копии (0b06be32 или копия до B2) по поведению, зелёный — текущее дерево. Записать кейс в docs/cases/h28-b2/ через case_record, reqId R-BUG-3, covered AC-1..AC-3; linkedTaskId task-my07oxfm-sn0bvh; после green вердикт R-BUG-3 с taskId task-my07oxfm-sn0bvh, case_gate. Не менять продукт, profile, state, analysis, :3080; временные файлы только /tmp. Вернуть red/green runId, команды/вывод/коды, revision/status, вердикт, case_gate и что не проверено.
