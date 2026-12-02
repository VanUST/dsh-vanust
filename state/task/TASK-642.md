---
id: TASK-642
kind: task
title: "FR2: устаревшая строка роли не считается занятой (сверка с живым состоянием)"
status: done
revision: 6
createdAt: 2026-12-02T12:33:36.866Z
updatedAt: 2026-12-02T12:57:21.726Z
boardId: task-mx63xa9i-5zvszh
nonScope: ["правка правила переиспользования (FR1) — уже сделано", "профиль и промпт", "развёртывание и перезапуск"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-341]
resultEvidence: ["releaseGoneAgents рядом с reconcileTasks: освобождает строку роли, только если рантайм доказал отсутствие сессии (childLiveness/runtimeGone); sessionId сохраняется", "stale-role-row.test.mjs: 2 падения до правки, 4/4 после; make verify 20/20", "TEST-146: красный mx641la7-2rk34-1 exit 1 (копия на 2892d5d), зелёный mx641p37-1p4lu-1 exit 0, verified", "taskboard-proof скрипты: chat-scope 26/26, close-stop 40/40, lease 27/27, limit 13/13, role 15/15", "tarball cc-dsh-taskboard-0.1.106.tgz несёт releaseGoneAgents и вызов в reconcileBoard"]
resultSummary: "FR2 реализован: загрузка доски освобождает строку роли, чью сессию рантайм больше не держит (тот же once-per-process sweep и тот же хук childLiveness, что у строк задач); sessionId сохраняется, правило FR1 не тронуто. Тест 4/4, кейс TEST-146 verified, make verify 20/20, taskboard 0.1.106."
role: BACKEND
scope: [plugins/taskboard/, plugins/orchestrator/]
---

Реализовать FR2: устаревшая строка роли не считается занятой. После перезапуска ребёнок умирает без события окончания, строка роли остаётся active с currentTaskId; нужно сверять её с живым состоянием (children[].running из журнала состояния) при загрузке доски или при делегации, один раз за процесс, и освобождать запись. Если источника правды нет — вернуть design_problem с названным местом.
