---
id: TASK-687
kind: task
title: "R-H29 — BACKEND: правило доказательства и возврат требования"
status: done
revision: 8
createdAt: 2026-12-23T10:02:43.689Z
updatedAt: 2026-12-23T10:30:47.385Z
acceptance:
  - text: "Названы diff, тесты (команды/вывод/коды), результат кейса R-H29 и что не проверено."
    done: false
boardId: task-mxzys1wd-jrhj2o
nonScope: ["Не менять project-state, panel, profile, docs, state и :3080; не выводить секреты", "Не вводить второй журнал; не ослаблять проверки"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: R-H29
reqIds: [R-H29]
resultEvidence: ["node docs/cases/h21-r29/check.mjs -> exit 0, rules 5", "node --test plugins/test-cases/test/*.test.mjs -> 109 pass", "case_gate task-mxzys1wd-jrhj2o -> blockers []"]
resultSummary: "R-H29 реализован: proof-rule.mjs с redFailureKind/criterionGaps/continuousUiEvidence/returnToPlanned/evidenceScope; case_run отказывает не-поведенческому красному (RED_NOT_BEHAVIOUR); тесты test-cases 109/109. Кейс r-h29... verified rev7, red mxzyuzdl-b5jrl-1, green mxzzm0tk-ripz5-1."
role: BACKEND
scope: [plugins/test-cases/, plugins/analysis/]
---

Реализовать R-H29 по критериям из записи анализа: (AC-1) контрольный (красный) прогон завершается конкретным нарушением проверяемого поведения; сбой импорта, запуска или подготовки контрольным прогоном не считается; (AC-2) каждый критерий приёмки связан с конкретным измеренным наблюдением на работающем продукте; подставленные числа и заглушки проверяют механизм, но не заменяют продукт; (AC-3) для видимого поведения интерфейса проверка идёт непрерывным сценарием на работающем интерфейсе с проверкой содержимого существенных промежуточных состояний; (AC-4) при недостаточности доказательства требование возвращается в planned штатным изменением статуса с сохранением истории; реализация не считается ошибочной только из-за недостатка доказательства; (AC-5) проверка механизма на искусственных данных указывается отдельно от продуктового доказательства. Исследовать текущие plugins/test-cases и plugins/analysis: что уже есть (wrong-product red, критерии/покрытие, история статусов, realism), чего не хватает, и добавить недостающие проверки без второго журнала и без ломки существующих контрактов. Независимый кейс пишет TESTER (docs/cases/h21-r29/); он связан с этой задачей. Вернуть diff, команды/вывод/коды, что не проверено; не менять project-state, panel, profile, docs, state и :3080.
