---
id: TASK-679
kind: task
title: "B21 Кейс называет все измеренные критерии"
status: done
revision: 5
createdAt: 2026-12-04T08:01:37.141Z
updatedAt: 2026-12-04T09:54:11.467Z
boardId: task-mx8p3639-flopc0
nonScope: ["Менять правило «один прогон на все критерии»", "Сервер не перезапускать"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: W-3
reqIds: [W-3]
resultEvidence: ["node scripts/accept-task.mjs"]
resultSummary: "accepted by installed build"
role: BACKEND
scope: [plugins/test-cases/, plugins/analysis/, tests/b21/]
---

Согласовать модель кейса с правилом доказательства (ARCH-CASE-2).

1. Запись кейса получает `coveredCriterionIds` — что прогон реально измерил; заполняется из `CASE_SUMMARY` при записи и прогоне; `criterionId` остаётся первым для старых кейсов.
2. `admitCloseRuns` берёт покрытие из записи кейса (`coveredCriterionIds`, иначе `[criterionId]`).
3. `case_criterion_required` сохраняется.
4. Требование с тремя критериями и кейсом, чей `CASE_SUMMARY` содержит все три, становится `proven` одним прогоном.

Проверки: `tests/b21/`, `make test ONLY=test-cases`, `make test ONLY=analysis`, `make verify`. Ответ: как заполняется покрытие, оба прогона, что не проверено. Верни сводку в задачу.
