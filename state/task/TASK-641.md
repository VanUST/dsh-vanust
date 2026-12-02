---
id: TASK-641
kind: task
title: "Кейс приёмки: продолжение прерванной задачи в её сессии"
status: done
revision: 5
createdAt: 2026-12-02T12:30:43.764Z
updatedAt: 2026-12-02T12:34:24.769Z
boardId: task-mx63tkpj-kqqr3z
nonScope: ["продуктовый код", "человеческий кейс a-child-session-serves-one-task", "перезапуск и сведение"]
owner:
  kind: agent
  label: TESTER
  sessionId: b430c591-9fc4-415c-9312-156c9e2a5abc
preset: tester
reqIds: [REQ-340]
resultEvidence: ["TEST-145: docs/cases/an-interrupted-task-resumes-its-recorded-session-while-a-rol.json, драйвер docs/cases/drivers/session-reuse-acceptance.mjs", "красный wrong-product: mx63woxw-wmxh2-1 exit 1 (git HEAD 9c68a6d), контроль mx63wkox-903os-1 exit 1", "зелёный: case_run mx63wsyt-fxzcl-1 exit 0, verified, runBy.taskId task-mx63lqbp-bft06o; case_gate ok", "драйвер PASS: 14 ok строк (та же задача продолжается, чужая получает нового ребёнка, бриф уходит записанной сессии)", "analysis agent-session-reuse rev 6: FR1 proven"]
resultSummary: "Кейс TEST-145 записан и измерен: красный на копии git HEAD, зелёный на текущем дереве (14 ok, exit 0), case_gate по TASK-639 зелёный; FR1 в записи анализа доказан."
role: TESTER
scope: [docs/cases/]
sessions:
  - sessionId: b430c591-9fc4-415c-9312-156c9e2a5abc
    label: TESTER
    role: TESTER
    status: sleeping
---

Записать и измерить приёмочный кейс для FR1/REQ-340: прерванная задача продолжается в своей сессии, роль, занятая другой задачей, получает нового ребёнка. Красный снять на копии git HEAD (canReuseAgent без taskId считает занятой любую active-строку), зелёный — на текущем дереве; записать кейс с reqId REQ-340 и criterionId FR1.
