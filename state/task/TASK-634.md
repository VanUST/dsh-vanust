---
id: TASK-634
kind: task
title: "H14/BACKEND — удалить пресет ревьювера, ревью только архитектором"
status: done
revision: 8
createdAt: 2026-12-22T11:58:20.333Z
updatedAt: 2026-12-22T12:33:19.342Z
acceptance:
  - text: "Названы изменённые файлы, команды/вывод/коды тестов и что не проверено."
    done: false
boardId: task-mxyngvgk-kqc3zj
nonScope: ["Не менять project-state, analysis, project-state-panel, taskboard, docs, state и :3080; не выводить секреты", "Не менять поведение тестера и роли, кроме удаления reviewer и перевода ревью на архитектора"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H56]
resultEvidence: ["node --test plugins/orchestrator/test/*.test.mjs -> tests 135 pass 135 fail 0", "node scripts/check-preset-configs.mjs -> ok, 119 row(s) validated, 0 refused; пресета reviewer нет", "case_get h14-preset-reviewer-...: verified rev5, coveredCriterionIds AC-1/AC-2/AC-3, green mxyoh90m-i1b57-1, red mxyogv8r-hofbd-1", "case_gate task-mxyngvgk-kqc3zj: ok true, blockers []"]
resultSummary: "Пресет reviewer удалён из профиля и оркестратора; REVIEWER/REVIEW и preset reviewer отклоняются с указанием ARCHITECT; делегированное, пакетное и economy-ревью идут роли ARCHITECT/preset architect; тесты оркестратора 135/135, check-preset-configs 119 rows ok; независимый кейс H14 verified rev5, red 24b1d004 run mxyogv8r-hofbd-1, green mxyoh90m-i1b57-1; case_gate ok."
role: BACKEND
scope: [profile/cordis.patch.yml, plugins/orchestrator/]
---

Удалить пресет reviewer из profile/cordis.patch.yml (preset-reviewer, families.reviewer, route reviewer) и из оркестратора: PRESET_IDS/ROLE_PRESETS/ROLE_WORK; роль REVIEWER должна отклоняться с понятной причиной, указывающей на ARCHITECT. delegate_review должен создавать задачу и запускать архитектора (role ARCHITECT, preset architect), включая economy-проход; одиночное ревью — через ARCHITECT. Обновить описания инструментов и тесты оркестратора/профиля, чтобы они не ожидали пресет reviewer. Проверить node --test plugins/orchestrator/test и scripts/check-preset-configs.mjs (если доступен), вернуть команды/вывод/коды. Не менять project-state, analysis, project-state-panel, taskboard, docs, state, production :3080; не запускать новый сервер; не выводить секреты.
