---
id: TASK-729
kind: task
title: "Кейс приёмки A-1: сигнал «непонятно» и аудит"
status: done
revision: 5
createdAt: 2026-12-04T17:59:23.271Z
updatedAt: 2026-12-04T18:10:52.399Z
acceptance:
  - text: "Кейс A-1 записан, automated, привязан к task-mx9adr23-eya51a, покрывает все три критерия REQ-021."
    done: false
  - text: "Красный на копии HEAD (без clarity_signal) и зелёный на рабочем дереве измерены; case_gate чист."
    done: false
boardId: task-mx9afwgk-5kdsos
nonScope: ["Не менять код, профиль и записи", "Не устанавливать и не перезапускать"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-342]
resultEvidence: ["Кейс a-1-signal-neponyatno-i-vyborochnyy-audit-signal-spisok-stat (TEST-073) rev 3: verified, linkedTaskId task-mx9adr23-eya51a, testHash 2d158bc0…", "Красный mx9agiju-ho46x-1 в /tmp/clarity-old (HEAD d83fa9be без clarity_signal и без скрипта аудита) — exit 1, 2/2 падают", "Зелёный mx9agkq7-5fbu0-1 на рабочем дереве — exit 0, 2/2, критерии A-1-C01…C03", "case_gate по task-mx9adr23-eya51a: blockers [], errors [], кейс в evidence"]
resultSummary: "Кейс A-1 записан и измерен: красный на копии HEAD (exit 1, 2/2 — нет clarity_signal и скрипта аудита), зелёный на дереве (exit 0, 2/2, три критерия). Драйвер проверяет и сигнал, и аудит, и неизменность байтов записей."
role: TESTER
scope: [docs/cases/]
---

Записать кейс приёмки A-1 (сигнал «непонятно» и аудит) и измерить его: красный на дереве без правки, зелёный на рабочем.

1. Драйвер `docs/cases/drivers/t-live-clarity.mjs`: запускает `node --test tests/b16/clarity.test.mjs` и `node scripts/audit-clarity.mjs --limit 2`, печатает `CASE_SUMMARY` с `metrics` и `coveredCriterionIds` по критериям A-1-C01…C03.
2. Красный: копия HEAD + драйвер и `tests/b16/` → exit 1 (нет clarity_signal). `case_run` mode red, cwd копии, `redSource: "wrong-product"`.
3. Зелёный: драйвер на рабочем дереве → exit 0. `case_run` mode green, `taskId: task-mx9adr23-eya51a`, expectedRevision из `case_get`.
4. `case_record`: `testPath: docs/cases/drivers/t-live-clarity.mjs`, `runCommand: node docs/cases/drivers/t-live-clarity.mjs`, `criterionId: A-1-C01`, `coveredCriterionIds` — все три, `reqId: REQ-021`, `linkedTaskId: task-mx9adr23-eya51a`, `surfaceFiles` — `plugins/analysis/package.json`, `plugins/orchestrator/package.json`, `realismReviewedBy: "orchestrator"`, `realismReviewedAt` — сейчас, `failsWhen`/`trigger`/`oracle`/`realism` по A-1.
5. `case_gate` по `task-mx9adr23-eya51a`.

Верни: id кейса, id прогонов, `CASE_SUMMARY`, вывод `case_gate`, что не проверено.
