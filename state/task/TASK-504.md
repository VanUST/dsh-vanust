---
id: TASK-504
kind: task
title: "H04–H05 — свести приёмку для закрытия задач"
status: done
revision: 8
createdAt: 2026-12-19T08:34:56.545Z
updatedAt: 2026-12-19T08:44:33.996Z
acceptance:
  - text: "Для H04 и H05 есть кейс и зелёный прогон, покрывающий все требования задачи с вердиктами тестировщика; красные прогоны exit 1, зелёные exit 0, case_gate по обеим задачам без блокеров; названо непроверенное."
    done: false
boardId: task-mxu5vqlg-3xoz8d
chore: true
choreReason: "Сведение независимой приёмки H04 и H05 для закрытия задач; не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/ARCHITECTURE.md, docs/analysis/harness-evolution.json", "Не перезапускать :3080; не менять требования; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["red: mxu5xquu-myihk-1 (H04), mxu5xsad-0cbby-1 (H05) — exit 1", "green: mxu5xv7q-6wb0o-1 (H04), mxu5xx26-dyu0o-1 (H05) — exit 0", "case_gate H04 → ok true, blockers [], checked 71; H05 → ok true, blockers [], checked 71", "docs/cases/h04-architect/acceptance.mjs; docs/cases/h05-verification/acceptance.mjs"]
resultSummary: "Добавлены агрегирующие кейсы полной приёмки H04 и H05; каждый одним зелёным прогоном запускает три ранее измеренных драйвера и содержит вердикты тестировщика по всем требованиям задач. red exit 1 на копиях без H04/H05, green exit 0, case_gate по обеим задачам без блокеров."
role: TESTER
scope: [docs/cases/]
---

Для закрытия задач H04 (task-mxt4gsg2-3nin3y) и H05 (task-mxt5k62c-di7hbl) добей независимую приёмку: для каждой задачи нужен один зелёный прогон кейса (или допустимый набор с одним первым run), в котором записаны вердикты тестировщика по ВСЕМ требованиям задачи: H04 — R-H03,R-H08,R-H09,R-H10,R-H11,R-H26; H05 — R-H12,R-H13,R-H14,R-H27. Добавь/расширь кейс(ы) в docs/cases/h04-architect/ и docs/cases/h05-verification/ так, чтобы один драйвер/один зелёный прогон проверял все требования задачи и покрывал их критерии (можно собрать из существующих драйверов/сценариев), с purpose acceptance, automated, realismReviewedBy orchestrator, linkedTaskId соответствующей задачи. Измерь red на копиях без H04/H05 и green на текущем дереве, запиши case_verify по всем требованиям задачи на новый runId, case_gate по обеим задачам. Продукт не меняй; верни пути, runId, вывод, коды возврата, case_gate и что не проверено.
