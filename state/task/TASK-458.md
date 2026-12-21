---
id: TASK-458
kind: task
title: "H02 — перепроверить кейсы после изменения scripts"
status: done
revision: 8
createdAt: 2026-12-16T15:11:53.978Z
updatedAt: 2026-12-16T15:20:35.390Z
acceptance:
  - text: "Все три кейса H02 verified без drift (case_gate не называет STALE), новые green runId записаны, вердикты R-H02/R-H07/R-H24 обновлены на новые runId."
    done: false
boardId: task-mxq9qphn-rq4cdx
chore: true
choreReason: "Повторная приёмка кейсов H02 после изменения поверхности scripts; не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/analysis/harness-evolution.json, docs/ARCHITECTURE.md", "Не перезапускать :3080; не менять статус H02; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["green runIds: transition mxq9rdj2-5cqfw-1, model mxq9rir9-krk4t-1, compat mxq9rkf1-rr93q-1 — exit 0", "case_gate task-mxq90v1n-a7psr2 → ok true, blockers [], checked 60", "case_verify: R-H02 → mxq9rdj2-5cqfw-1, R-H07 → mxq9rir9-krk4t-1, R-H24 → mxq9rkf1-rr93q-1"]
resultSummary: "Все три кейса H02 перепроверены на текущем дереве после изменения поверхности scripts: green exit 0, case_gate ok true, blockers пусто, drift null; вердикты R-H02, R-H07, R-H24 обновлены на новые runId. Кейсы, продукт и scripts не менялись."
role: TESTER
scope: [docs/cases/]
---

После обновления scripts/file-size-baseline.json поверхность scripts изменилась; case_gate H02 показывает STALE у transition.mjs и compat.mjs (driftReason: surface files changed since lastVerified: scripts). Перепроверь на текущем дереве case_run green все три кейса H02 (transition, model, compat) и запиши новые вердикты case_verify для R-H02, R-H07, R-H24 по новым зелёным runId; кейсы и продукт не меняй, red не перемеряй. Верни новые runId и результат case_gate по task-mxq90v1n-a7psr2. Не перезапускай :3080.
