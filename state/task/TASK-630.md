---
id: TASK-630
kind: task
title: "Кейс приёмки: гейт debt_limit и число долга (красный → зелёный)"
status: done
revision: 6
createdAt: 2026-12-02T11:13:34.177Z
updatedAt: 2026-12-02T12:30:44.246Z
boardId: task-mx612cff-dzax93
nonScope: ["продуктовый код плагинов", "ревизия 144 требований (отдельная задача)", "профиль и развёртывание"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-331, REQ-332, REQ-333, REQ-334]
resultEvidence: ["TEST-144: docs/cases/the-evidence-debt-is-counted-once-and-the-l1-l2-debt-gate-re.json, драйвер docs/cases/drivers/debt-gate-acceptance.mjs", "красный wrong-product: mx617qgw-r64qn-1 exit 1 (git HEAD 731cb3a), контроль mx617mtm-uydkv-1 exit 1", "зелёный: case_run mx617tsk-niuwg-1 exit 0, verified, revision 4, runBy.taskId task-mx60b895-km94cw; case_gate ok, redSource wrong-product", "драйвер PASS: отказ L1/L2 debt_limit с тремя старейшими, waiver в журнале, DEBT в index.json/snapshot.md/ленте (11/10)", "живой debt().count текущего дерева: 6 при пороге 10"]
resultSummary: "Кейс приёмки TEST-144 записан и измерен: красный на копии git HEAD (mx617qgw-r64qn-1, exit 1), зелёный на текущем дереве (mx617tsk-niuwg-1, exit 0, verified), case_gate по TASK-627 чист; живой debt().count = 6 при пороге 10."
role: TESTER
scope: [docs/cases/]
---

Написать и измерить приёмочный кейс долга доказательств (FR1/FR2/FR3): драйвер в temp-workspace с 11 planned требованиями, delegate_task L1/L2 отказывает debt_limit и называет три самых старых; TESTER/CRITIC/read-only/attach проходят; debtWaiver с журналом снимает отказ; число в index.json/snapshot.md/ленте совпадает с debt().count. Снять красный на копии git HEAD и зелёный на текущем дереве, записать кейс.
