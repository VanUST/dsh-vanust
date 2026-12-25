---
id: TASK-658
kind: task
title: "Основание R-H31 — постоянный документ плана"
status: done
revision: 6
createdAt: 2026-12-22T14:08:12.894Z
updatedAt: 2026-12-22T14:09:20.887Z
acceptance:
  - text: "Названы изменения, команды/вывод/коды и результат analysis_check."
    done: false
boardId: task-mxys3w9j-zq5h6r
chore: true
choreReason: "Прямое поручение владельца продолжать план: основание требования должно быть постоянным и проверяемым."
nonScope: ["Не менять текст требований, критерии, продуктовый код, profile, state и :3080; не выводить секреты"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 8305d862-8404-4800-a57c-f649aebae5a8
preset: backend
resultEvidence: ["diff 4 пути: R-H31 path .dsh/taskboard.json -> HARNESS-PLAN.md; section -> ### Item H11 — Прогноз и предел затрат; sha 4f972957…; fingerprint 925f5b4c…", "analysis_meta: rev 164, errors 0, warnings 0; AUTH R-H31 approved true"]
resultSummary: "Основание R-H31 переведено на постоянный HARNESS-PLAN.md (раздел Item H11), sha256 4f972957…; specHash сохранён; fingerprint 925f5b4c…; analysis_check ok, основание R-H31 approved."
role: BACKEND
scope: [docs/analysis/harness-evolution.json]
sessions:
  - sessionId: 8305d862-8404-4800-a57c-f649aebae5a8
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-22T11:49:00.946Z
---

В docs/analysis/harness-evolution.json перевести основание R-H31 на постоянный документ HARNESS-PLAN.md: source {kind:"document", by:"owner", specHash:<сохранить существующий specHash>, document:{path:"HARNESS-PLAN.md", sha256:<текущий sha256 HARNESS-PLAN.md>, section:"### Item H11 — Прогноз и предел затрат"}}; проверить, что section существует; пересчитать fingerprint; rev/updatedAt не менять; analysis_check/analysis_meta без ошибок; R-H31 basis approved. Вернуть изменения, команды/вывод/коды; не менять продукт, state и :3080.
