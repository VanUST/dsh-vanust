---
id: TASK-686
kind: task
title: "R-H29 — TESTER: независимый кейс правила доказательства"
status: review
revision: 14
createdAt: 2026-12-23T10:02:33.395Z
updatedAt: 2026-12-23T10:27:34.677Z
acceptance:
  - text: "Названы red runId, вывод/коды, revision/status, linkedTaskId, coveredCriterionIds и что не проверено."
    done: false
boardId: task-mxzyrt3d-7ov1rt
nonScope: ["Не менять продукт, profile, state, analysis и :3080; не выводить секреты", "Не подгонять кейс под реализацию"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqId: R-H29
reqIds: [R-H29]
role: TESTER
scope: [docs/cases/h21-r29/, docs/cases/]
---

Написать независимый кейс R-H29 в docs/cases/h21-r29/ по критериям из docs/analysis/harness-evolution.json: (AC-1) красный прогон падает на конкретном нарушении поведения, а не на импорте/запуске/подготовке; (AC-2) каждый критерий приёмки связан с измеренным наблюдением на работающем продукте, заглушки не заменяют продукт; (AC-3) видимое поведение интерфейса проверяется непрерывным сценарием с содержимым промежуточных состояний; (AC-4) недостаток доказательства возвращает требование в planned с сохранением истории и не объявляет реализацию ошибочной; (AC-5) проверка механизма на искусственных данных указана отдельно от продуктового доказательства. Связать кейс с задачей реализации task-mxyxw... (создаётся отдельно BACKEND-задачей R-H29; подставить её id после создания), coveredCriterionIds AC-1..AC-5. Проверить публичные функции test-cases/analysis (case_run/acceptance, proofRuns/analysis_delta, realism/искусственные данные); если механизма нет — кейс должен падать по поведению на текущем дереве и назвать точный пробел. Измерить wrong-product red на прошлой версии (копия 0b06be32 или иная до изменения) и green на текущем дереве; где продукт не реализован — вернуть отказ и не записывать ложный вердикт. Записать через case_record с failsWhen/trigger/oracle/realism и критериями. Вернуть red/green runId, revision/status, причины, что не проверено; не менять продукт, profile, state, analysis и :3080; временные файлы только /tmp. Order: этот кейс пишется до реализации BACKEND; green после неё.
