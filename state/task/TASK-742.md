---
id: TASK-742
kind: task
title: "Кейс приёма: основной критерий I-2 и перепрогон"
status: done
revision: 5
createdAt: 2026-12-04T18:23:06.638Z
updatedAt: 2026-12-04T18:42:23.459Z
acceptance:
  - text: "criterionId кейса = I-2-C01, coveredCriterionIds сохранены на всех шести, кейс перемерен зелёным и verified."
    done: false
  - text: "Записи анализа руками не правились; изменение записи кейса названо в отчёте."
    done: false
boardId: task-mx9baeml-b5fwrk
nonScope: ["Не менять драйвер и тесты", "Не закрывать задачи", "Не перезапускать сервер"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-341]
resultEvidence: ["case_update отказал CASE_FIELD_UNKNOWN: criterionId и coveredCriterionIds не входят в изменяемые поля — основной критерий кейса задаётся только при создании", "Кейс остался rev 3: criterionId I-1-C01, coveredCriterionIds I-1-C01…I-2-C03, status verified, lastVerified mx9acmyj-ynooc-1", "Решение: не менять кейс, а научить запись анализа читать покрытие — делегировано отдельной задачей"]
resultSummary: "Попытка сменить основной критерий кейса отклонена самим продуктом: case_update не принимает criterionId/coveredCriterionIds, они задаются только при создании. Значит путь не в правке кейса, а в том, чтобы запись анализа принимала любой названный критерий, а не только основной — это отдано отдельной задачей, кейс и прогон не тронуты."
role: TESTER
scope: [docs/cases/]
---

Сделать так, чтобы запись анализа могла принять кейс приёма как доказательство требования I-2.

1. `case_get` кейса `i-1-i-2-priem-trebovaniya-iz-soobshcheniya-i-avtoarkhiv-cher` — зафиксируй revision, criterionId, coveredCriterionIds.
2. `case_update`: `criterionId: "I-2-C01"`, `coveredCriterionIds` оставить все шесть (I-1-C01…I-2-C03), human с пояснением почему (кейс покрывает оба требования; основным становится критерий автоархива, потому что доказательство I-1 уже записано).
3. `case_run` зелёный на текущем дереве; если кейс стал stale — сначала red на копии старого дерева, затем green.
4. Верни: ревизию до/после, новый lastVerified.runId, criterionId и покрытие, что не проверено.
