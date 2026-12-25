---
id: TASK-662
kind: task
title: "R-H45 — BACKEND: пересмотр решения по факту, маршрут возврата и пакет владельцу"
status: done
revision: 7
createdAt: 2026-12-22T14:33:14.095Z
updatedAt: 2026-12-22T16:55:25.772Z
acceptance:
  - text: "Названы diff, тесты (команды/вывод/коды), результат кейса R-H45 и что не проверено."
    done: false
boardId: task-mxyt02e7-10k4ld
nonScope: ["Не менять project-state, project-state-panel, profile, docs, state и :3080; не выводить секреты", "Не вводить второе хранилище и новый движок ревью; не снижать порог задним числом"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: R-H45
reqIds: [R-H45]
resultEvidence: ["node docs/cases/h19-r45/r45.mjs -> exit 0, metrics ok/ac1/ac2/ac3/ac4 = 1", "node --test plugins/analysis/test/*.test.mjs -> 110 pass; taskboard 152 pass; orchestrator 137 pass; exit 0", "case h19-r-h45-... verified rev4, coveredCriterionIds AC-1..AC-4; case_gate(task-mxyt02e7-10k4ld) ok true, blockers []", "analysis_intake prove R-H45 -> rev 172, status proven"]
resultSummary: "R-H45 реализован на существующих записях: агент пишет observation/forecast/falsification решения с историей и причиной; пересмотр решения создаёт pending impact только по связанным требованиям и их задачам, taskCloseRefusal блокирует только затронутую задачу; analysis.change возвращает пакет владельцу; доска получила routeReturn с единой маршрутизацией и resumeAfterRequirementChange; reply отклоняет снимок прошлой версии architect_answer_stale. Независимый кейс h19-r-h45... verified rev4 покрывает AC-1..AC-4; red mxytaapo-pn8mk-1, green mxytjngg-unnih-1."
role: BACKEND
scope: [plugins/analysis/, plugins/orchestrator/, plugins/taskboard/, plugins/test-cases/]
---

Реализовать R-H45 на существующих записях, без второго журнала и нового движка ревью. Решения архитектора (ARCH-H-24, ещё не записано в decisions из-за owner_only_field): (1) наблюдение «специалист скопировал правило при формально пройденных проверках» связывается с прогнозом решения и открывает пересмотр: архитектор правит forecast/falsification с причиной, порог задним числом не снижается; (2) единая причина возврата маршрутизирует: обычная ошибка — исполнителю; слабое доказательство — тестировщику; ошибочная архитектура или систематический пропуск — тому же архитектору; изменение замысла/полномочий/контракта, ослабление проверки, превышение предела, необратимость — владельцу с наблюдением, вариантами, ценой и рекомендацией; (3) пересмотр несёт затронутый набор и требует повторной проверки только его, старые утверждения и история сохраняются; (4) при изменении требования архитектор передаёт владельцу пакет (наблюдение, варианты, цена, рекомендация), ответ к прошлой версии отклоняется, после ответа на текущую версию зависимая работа возобновляется с новыми критериями, независимая не останавливалась. Переиспользовать существующее: forecast/falsification и history.decisionChanges в plugins/analysis, analysis_impact→analysis_stale, версия требования, architect_answer_stale в plugins/taskboard/lib/apply-tools.mjs, approvals[], needs-rebrief, возврат тому же архитектору в orch-policy, delegate_review fail→active. Не менять поведение существующих контрактов ломающе; сохранить тесты. Добавить/обновить тесты и прогнать затронутые наборы; вернуть diff, команды/вывод/коды и что не проверено. Кейс пишет независимый TESTER (docs/cases/h19-r45/) и связывает его с этой задачей.
