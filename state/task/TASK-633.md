---
id: TASK-633
kind: task
title: "Восстановить основание R-H39/R-H40 и пересчитать fingerprint"
status: done
revision: 7
createdAt: 2026-12-22T11:48:47.800Z
updatedAt: 2026-12-22T11:54:01.508Z
acceptance:
  - text: "Названы изменения, команды/вывод/коды и результат analysis_check."
    done: false
boardId: task-mxyn4irf-4vfjy3
chore: true
choreReason: "Прямое поручение владельца обновить устаревшее основание требований и пересчитать fingerprint."
nonScope: ["Не менять текст требований, критерии, решения, approvals, продукт, state и :3080; не выводить секреты"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["diff: R-H39/R-H40 source.document.sha256 06f8032c… -> ab613cea…; fingerprint 858ad27a… -> a5d3326c…; 3 строки", "sha256sum notes/TODO.md -> ab613ceaf55b21b942f9c854c994d14147964e403a41fcf34a57687f4968a925", "analysis_meta/analysis_check -> ok true, rev 134, fingerprintMatches true, errors 0, warnings 0, provable 42/55"]
resultSummary: "Основание R-H39/R-H40 обновлено на текущий notes/TODO.md (sha256 ab613cea…), fingerprint пересчитан (a5d3326c…), запись не hand-edit; analysis_check ok, errors 0, warnings 0; provable 42/55."
role: BACKEND
scope: [docs/analysis/harness-evolution.json]
---

В docs/analysis/harness-evolution.json обновить только source.document.sha256 у требований R-H39 и R-H40 на текущий sha256 notes/TODO.md (ab613ceaf55b21b942f9c854c994d14147964e403a41fcf34a57687f4968a925), не меняя section, текст, критерии, решения и approvals. Пересчитать поле fingerprint записи по её семантическому содержимому (через plugins/analysis fingerprintOf/semanticSlice), не меняя rev/updatedAt. Проверить analysis_check/analysis_meta: check ok, ошибок нет, запись не считается hand-edit. Вернуть точные diff-изменения, команды/вывод/коды и результат проверки. Не менять продукт, другие файлы и :3080.
