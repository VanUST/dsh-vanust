---
id: TASK-479
kind: task
title: "H03 — обновить фикстуры и покрыть новые отказы"
status: done
revision: 11
createdAt: 2026-12-18T14:11:11.525Z
updatedAt: 2026-12-18T14:39:54.140Z
acceptance:
  - text: "Все три кейса H03 имеют корректную фикстуру измерения сборки, проверяют пропущенную ревизию, сбой приёма документа и повтор operationId; red exit 1, green exit 0, вердикты обновлены, case_gate без блокеров; названо непроверенное."
    done: false
boardId: task-mxt2gcy6-kyzm9r
chore: true
choreReason: "Обновление независимых кейсов H03 после ужесточения проверки сборки и новых отказов; не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/ARCHITECTURE.md, docs/analysis/harness-evolution.json", "Не перезапускать :3080; не менять требования; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["red /tmp/h03-red-2-mxqat0: mxt2r1cp-19xhk-1, mxt2r2jy-vdg0i-1, mxt2r3p8-52558-1 — exit 1", "green /home/iustimov/dsh-kit: mxt2r6ar-1d2uq-1 (rights), mxt2r7cq-dafif-1 (versions), mxt2r8kj-cm4wf-1 (rules) — exit 0", "case_gate task-mxqa10f6-3rod5q → ok true, blockers [], drift null, checked 63", "rules: noStateDir build_measurement_unknown, missedPlan acceptance_plan_revision_mismatch, intakeCaseRefused 1, intakeRepeat true, documentHashRequired document_hash_required, gateAfter true"]
resultSummary: "Фикстуры H03 обновлены реальным измерением state/views/index.json и каноническим buildHash; кейсы покрывают отсутствие измерения и каталога state/, пропуск ревизии плана, отказ записи кейса при приёме документа и повтор operationId; после исправления product все три кейса red exit 1 на копии без H03 и green exit 0, вердикты R-H04/R-H05/R-H06/R-H24 обновлены, case_gate ok true без блокеров."
role: TESTER
scope: [docs/cases/]
---

После третьего исправления H03 обнови фикстуры/драйверы docs/cases/h03-consent/{rights.mjs,versions.mjs}: добавь в одноразовое состояние state/views/index.json с drift.running (profileHash, plugins) и реальный канонический buildHash = sha256 {profileHash, plugins}, не подставляй фиктивные sha256:aaa/build-a; проверь отказ build_measurement_unknown и без каталога state/. В rules.mjs добавь: пропущенную ревизию затронутого пункта (planRevisions не содержит пункт, который затронут) — отказ; приём документа при отказе записи кейса/пункта — требования не подтверждены (draft/refused); повтор приёма с тем же operationId после восстановления — одна запись. В versions.mjs при необходимости замени проверку сбоя итога на сбой посередине приёма документа. Переизмерь red на копии без H03 (обнови копию /tmp/h03-red-2-mxqat0 или новую) и green всех трёх кейсов на текущем дереве, обнови case_verify R-H04/R-H05/R-H06/R-H24 и case_gate по task-mxqa10f6-3rod5q. Не меняй продукт; верни runId, вывод, коды возврата, case_gate и что не проверено.
