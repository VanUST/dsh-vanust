---
id: TASK-733
kind: task
title: "Связь прогона кейса приёма с требованием I-2 (автоархив)"
status: done
revision: 3
createdAt: 2026-12-04T18:09:39.500Z
updatedAt: 2026-12-04T18:09:49.327Z
acceptance:
  - text: "Прогон кейса TEST-072 записан в трассировку I-2 и требование становится proven"
    done: false
boardId: task-mx9at5bc-fe2hq6
inline: true
reqIds: [REQ-341]
resultEvidence: ["Кейс i-1-i-2-priem-trebovaniya-iz-soobshcheniya-i-avtoarkhiv-cher: verified, прогон mx9acmyj-ynooc-1, coveredCriterionIds I-1-C01…I-2-C03 — покрывает три критерия I-2"]
resultSummary: "Работы в коде нет: измеренный зелёный прогон кейса приёма (mx9acmyj-ynooc-1) уже покрывает критерии I-2-C01…C03; задача связывает этот прогон с требованием I-2 через обычный путь закрытия."
---

Связать измеренный зелёный прогон кейса i-1-i-2-… (runId mx9acmyj-ynooc-1, покрывает I-2-C01…C03) с требованием I-2 записи init-intake, чтобы оно стало proven через обычный путь закрытия. Работы в коде нет: прогон уже измерен, не хватает только связи.
