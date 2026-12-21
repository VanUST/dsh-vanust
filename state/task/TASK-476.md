---
id: TASK-476
kind: task
title: "H03 — проверить отсутствие измерения и живой пункт плана"
status: done
revision: 8
createdAt: 2026-12-18T13:51:11.207Z
updatedAt: 2026-12-18T14:12:06.285Z
acceptance:
  - text: "Кейсы проверяют отсутствие измерения, реальное изменение пункта плана, обязательный documentHash и сохранение старых приёмок; red/green измерены, вердикты обновлены, case_gate без блокеров; названо непроверенное."
    done: false
boardId: task-mxt1qmln-t89vzg
chore: true
choreReason: "Расширение независимых кейсов H03 по находкам архитектора; не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/ARCHITECTURE.md, docs/analysis/harness-evolution.json", "Не перезапускать :3080; не менять требования; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["red /tmp/h03-red-2-mxqat0: mxt1t7wz-r8911-1, mxt1t954-5u4ra-1, mxt1tacg-v0kg5-1 — exit 1", "green /home/iustimov/dsh-kit: mxt1tdc8-20qdp-1 (rights), mxt1tedh-az50i-1 (versions), mxt1tf9d-ngog2-1 (rules) — exit 0", "case_gate task-mxqa10f6-3rod5q → ok true, blockers [], drift null, checked 63", "rules: requirementVersion 3, livePlanRevision 2, noMeasurement build_measurement_unknown, documentHashRequired document_hash_required, oldAcceptance PA-V2@2; versions: writeFailure write_failed, writeRetryOk true"]
resultSummary: "Кейсы H03 усилены по вердикту архитектора: rules.mjs проверяет отсутствие измерения/дрейфа (build_measurement_unknown), реальное изменение state/plan (acceptance_plan_revision_mismatch), обязательный documentHash (document_hash_required), сохранение старых приёмок; versions.mjs воспроизводит реальный отказ записи (write_failed) и безопасный повтор operationId. Все три кейса red exit 1 на копии без H03 и green exit 0; вердикты и case_gate без блокеров."
role: TESTER
scope: [docs/cases/]
---

После исправлений H03 по вердикту архитектора: расширь docs/cases/h03-consent/rules.mjs (или добавь проверки) на: отсутствие файла измерения/дрейфа — отказ build_measurement_unknown; реальное изменение пункта плана после просмотра — отказ acceptance_plan_revision_mismatch (менять state/plan в одноразовой фикстуре, а не сохранённый снимок); приём документа без documentHash — отказ document_hash_required; старые приёмки не пересверяются при росте версии (история сохранена). В versions.mjs добавь реальный сбой посередине записи, если это воспроизводимо без правки продукта (иначе назови ограничение). Переизмерь green всех трёх кейсов на текущем дереве, при необходимости red на копии /tmp/h03-red-2-mxqat0 (или новой копии без H03), обнови case_verify R-H04/R-H05/R-H06/R-H24, case_gate по task-mxqa10f6-3rod5q. Кейсы и продукт не меняй; верни runId, вывод, коды возврата, case_gate и что не проверено.
