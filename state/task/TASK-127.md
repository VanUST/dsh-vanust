---
id: TASK-127
kind: task
title: "Кейс приёмки I-1/I-2: приём требования и автоархив"
status: done
revision: 5
createdAt: 2026-12-04T17:56:07.890Z
updatedAt: 2026-12-04T17:59:24.109Z
acceptance:
  - text: "Кейс I-1/I-2 записан, automated с реальным драйвером, привязан к task-mx9a9r44-avvrqw, покрывает все критерии REQ-019 и REQ-020."
    done: false
  - text: "Красный на копии HEAD (без analysis_intake) и зелёный на рабочем дереве измерены; case_gate чист."
    done: false
boardId: task-mx9abpu9-n5hmpk
nonScope: ["Не менять код плагинов, профиль и документы", "Не устанавливать архивы и не перезапускать 3080"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-019, REQ-020]
resultEvidence: ["Кейс i-1-i-2-priem-trebovaniya-iz-soobshcheniya-i-avtoarkhiv-cher (TEST-072) rev 3: verified, linkedTaskId task-mx9a9r44-avvrqw, testHash cb6aec84…", "Красный mx9aclc3-k2ezn-1 в /tmp/intake-old (HEAD d83fa9be без draft/confirm/archive и без analysis_intake) — exit 1, 2/2 падают", "Зелёный mx9acmyj-ynooc-1 на рабочем дереве — exit 0, 2/2, все шесть критериев I-1-C01…I-2-C03", "case_gate по task-mx9a9r44-avvrqw: blockers [], errors [], кейс в evidence"]
resultSummary: "Кейс I-1/I-2 записан и измерен: красный на копии HEAD (exit 1, 2/2 — нет draft/confirm/archive и строки в профиле), зелёный на дереве (exit 0, 2/2, шесть критериев). Драйвер проверяет и поведение, и монтаж инструмента в профиле."
role: TESTER
scope: [docs/cases/]
---

Записать кейс приёмки I-1 и I-2 (приём требования из сообщения и автоархив) и измерить его: красный на дереве без правки, зелёный на рабочем.

1. Драйвер `docs/cases/drivers/t-live-intake.mjs`: запускает `node --test tests/b13/intake.test.mjs` и проверку allow-list (`profile/cordis.patch.yml` содержит `analysis_intake`), печатает `CASE_SUMMARY` с `metrics` и `coveredCriterionIds` по всем шести критериям (I-1-C01…C03, I-2-C01…C03) и решает, какой `criterionId` первый.
2. Красный: копия HEAD без правки + драйвер и `tests/b13/` → exit 1 (нет draft/confirm/archive и нет analysis_intake). `case_run` mode red, cwd копии, `redSource: "wrong-product"`.
3. Зелёный: драйвер на рабочем дереве → exit 0, все критерии названы. `case_run` mode green, `taskId: task-mx9a9r44-avvrqw`, expectedRevision из `case_get`.
4. `case_record`: `testPath: docs/cases/drivers/t-live-intake.mjs`, `runCommand: node docs/cases/drivers/t-live-intake.mjs`, `criterionId` — первый из I-1, `coveredCriterionIds` — все шесть, `reqId: REQ-019`, `linkedTaskId: task-mx9a9r44-avvrqw`, `surfaceFiles` — `plugins/analysis/package.json`, `plugins/project-state/package.json`, `plugins/project-state-panel/package.json`, `realismReviewedBy: "orchestrator"`, `realismReviewedAt` — сейчас, `failsWhen`/`trigger`/`oracle`/`realism` по I-1 и I-2.
5. `case_gate` по `task-mx9a9r44-avvrqw`.

Верни: id кейса, id прогонов, `CASE_SUMMARY`, вывод `case_gate`, что не проверено. Задачи не закрывай.
