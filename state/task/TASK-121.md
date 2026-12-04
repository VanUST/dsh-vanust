---
id: TASK-121
kind: task
title: "Кейс приёмки D-1: реестр и гейт записи"
status: done
revision: 5
createdAt: 2026-12-04T17:39:50.296Z
updatedAt: 2026-12-04T17:56:08.304Z
acceptance:
  - text: "Кейс D-1 записан, привязан к task-mx99lg10-gv9njo (B21 фаза 2), automated с реальным драйвером, покрывает все критерии REQ-018."
    done: false
  - text: "Красный на копии HEAD d83fa9be (без реестра и гейта) и зелёный на рабочем дереве измерены; case_gate чист."
    done: false
boardId: task-mx99qri1-895ghz
nonScope: ["Не менять код плагинов, скрипты и документы", "Не устанавливать архивы и не перезапускать 3080"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-018]
resultEvidence: ["Кейс d-1-reestr-zhivykh-dokumentov-i-geyt-zapisi-otkaz-efemernomu (TEST-071) rev 6: verified, linkedTaskId task-mx99lg10-gv9njo, testHash 2ee049d7…", "Красный mx99snc6-0470a-1 в /tmp/docs-old (HEAD d83fa9be без реестра и гейта): exit 1, 0/3", "Зелёный mx99sr2t-f1shx-1 на рабочем дереве: exit 0, 3/3, coveredCriterionIds REQ-018-C01…C04", "case_gate по task-mx99lg10-gv9njo: blockers [], errors [], кейс в evidence"]
resultSummary: "Кейс D-1 записан и измерен: красный на копии HEAD без реестра и гейта (exit 1, 0/3), зелёный на рабочем дереве (exit 0, 3/3, все четыре критерия REQ-018); первый зелёный упал из-за команды драйвера (--propose без --registry-only), драйвер исправлен и перемерен. case_gate чист, закрытие B21 приняло прогон."
role: TESTER
scope: [docs/cases/]
---

Записать кейс приёмки требования D-1 (реестр живых документов и гейт записи) и измерить его: красный на дереве без правки, зелёный на рабочем.

1. Драйвер `docs/cases/drivers/t-live-docs.mjs`: запускает `node --test tests/b20/registry-gate.test.mjs`, `node scripts/check-documentation.mjs --registry-only` и проверку, что `--propose docs/plan-d1-probe.md` отказывает `document_ephemeral` **и файл не создаётся** (после прогона `test -e` → нет); печатает `CASE_SUMMARY` с `metrics` и `coveredCriterionIds` по всем критериям REQ-018; exit 0 только если всё прошло.
2. Красный: копия HEAD (`git archive HEAD | tar -x -C /tmp/docs-old`), в неё драйвер и `tests/b20/`; запустить → ожидается exit 1 (нет реестра и гейта). Записать `case_run` mode red, cwd копии, `redSource: "wrong-product"`.
3. Зелёный: драйвер на рабочем дереве → exit 0, все критерии названы. `case_run` mode green, `taskId: task-mx99lg10-gv9njo`, expectedRevision из `case_get`.
4. `case_record`: `testPath: docs/cases/drivers/t-live-docs.mjs`, `runCommand: node docs/cases/drivers/t-live-docs.mjs`, `criterionId` — первый критерий REQ-018, `coveredCriterionIds` — все четыре, `reqId: REQ-018`, `linkedTaskId: task-mx99lg10-gv9njo`, `surfaceFiles` — `docs/INDEX.md`, `scripts/check-documentation.mjs`, `plugins/project-state/lib/docs-registry.mjs`, `realismReviewedBy: "orchestrator"`, `realismReviewedAt` — сейчас, `failsWhen`/`trigger`/`oracle`/`realism` по D-1.
5. `case_gate` по `task-mx99lg10-gv9njo`.

Верни: id кейса, id прогонов, вывод CASE_SUMMARY и case_gate, что не проверено. Задачи не закрывай.
