---
id: TASK-110
kind: task
title: "Кейс и измерение гейтов закрытия"
status: done
revision: 6
createdAt: 2026-12-04T16:43:11.516Z
updatedAt: 2026-12-04T16:52:34.165Z
acceptance:
  - text: "Кейс записан, называет критерии B-1 и привязан к task-mx97dojm-iackwc; красный измерен на копии дерева без правки, зелёный — на рабочем дереве."
    done: false
  - text: "Один зелёный прогон покрывает все критерии B-1 и печатает CASE_SUMMARY с coveredCriterionIds."
    done: false
  - text: "После прогона case_gate по task-mx97dojm-iackwc чист, а запись init-board переводит B-1 в proven при закрытии задачи."
    done: false
boardId: task-mx97px9d-fhmhu8
nonScope: ["Не менять продуктовый код и тесты", "Не устанавливать и не перезапускать", "Не трогать старые строки review"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-016]
resultEvidence: ["Красный mx980hh8-i5joc-1: node docs/cases/drivers/t-live-board-gates.mjs в /tmp/board-gates-old (HEAD ea1c4925, продукт d83fa9be без правки) — exit 1, pass 1 / fail 3: три набора тестов гейтов падают, check-portability 20/20 проходит", "Зелёный mx980kk2-7ej18-1: тот же драйвер в рабочем дереве — exit 0, 4/4, CASE_SUMMARY coveredCriterionIds REQ-016-C01…C05", "Кейс b-1-doska-zakryvaet-zadachu-po-obyavlennym-pravilam-chetyre (TEST-069) rev 6: verified, linkedTaskId task-mx97px9d-fhmhu8, testHash 87439aea…, redFirst mx980hh8, lastVerified mx980kk2", "case_gate по task-mx97px9d-fhmhu8: blockers [], testHashOk true, redSource wrong-product, runBy tester"]
resultSummary: "Кейс B-1 перепривязан к этой задаче и перемерен на тех же байтах драйвера: красный mx980hh8-i5joc-1 на копии дерева без правки (exit 1, три набора тестов гейтов падают), зелёный mx980kk2-7ej18-1 на рабочем дереве (exit 0, 4/4, все пять критериев названы). Кейс verified; закрытие передаёт прогон в запись анализа."
role: TESTER
scope: [docs/cases/]
---

Записать кейс приёмки требования B-1 («доска закрывает задачу по объявленным правилам») и измерить его: красный на дереве без четырёх исправлений, зелёный на рабочем дереве.

Правка уже в дереве (задача task-mx97dojm-iackwc): `task_update` применяет `changeClass`; класс при закрытии считается по файлам задачи; гейт критериев засчитывает `criterionId` или `coveredCriterionIds`; `shellResolution` всегда требует пресет, у BACKEND появился `task_close`, `accept-task` умеет `--resolve-shell`. Тесты: `close-gates.test.mjs`, `batch-gate.test.mjs`, `accept-task-shell.test.mjs`.

Шаги:
1. Написать драйвер `docs/cases/drivers/t-live-board-gates.mjs`: запускает три набора тестов (`node --test <file>` ×3) и `node scripts/check-portability.mjs`, сводит результаты и печатает `CASE_SUMMARY` с `metrics` и `coveredCriterionIds` по всем критериям B-1; exit 0 только если всё прошло.
2. Красный: одноразовая копия дерева без исправлений (`git archive HEAD | tar -x -C /tmp/board-gates-old` или `git worktree add`), положить туда драйвер и три теста, запустить драйвер. Ожидается exit 1: тесты четырёх гейтов падают на старом коде. Записать через `case_run` (mode red, cwd копии, `redSource: "wrong-product"`, без контроля).
3. Зелёный: драйвер на рабочем дереве. Ожидается exit 0, все критерии названы. Записать через `case_run` (mode green, `taskId: task-mx97dojm-iackwc`, expectedRevision из `case_get`).
4. `case_record` заранее: `testPath: docs/cases/drivers/t-live-board-gates.mjs`, `runCommand: node docs/cases/drivers/t-live-board-gates.mjs`, `criterionId` — первый критерий B-1, `coveredCriterionIds` — все, `reqId` — B-1 (или REQ-016 по зеркалу), `linkedTaskId: task-mx97dojm-iackwc`, `surfaceFiles` — `plugins/taskboard/package.json`, `plugins/test-cases/package.json`, `plugins/orchestrator/package.json`, `realismReviewedBy: "orchestrator"`, `realismReviewedAt` — текущее время, `failsWhen`/`trigger`/`oracle`/`realism` по B-1.
5. `case_gate` по `task-mx97dojm-iackwc` — без блокеров.

Верни: id кейса, id красного и зелёного прогонов, вывод драйвера (проверки и exit), вывод `case_gate`, что не проверено. Задачи не закрывай.
