---
id: TASK-642
kind: task
title: "Основания R-H56–R-H59 и актуальный sha notes/TODO.md"
status: done
revision: 8
createdAt: 2026-12-22T12:42:04.941Z
updatedAt: 2026-12-22T13:23:29.592Z
acceptance:
  - text: "Названы изменения, команды/вывод/коды и результат analysis_check."
    done: false
boardId: task-mxyp0x4g-z7a81w
chore: true
choreReason: "Прямое поручение владельца оформить основания новых требований и восстановить устаревшее основание задним числом."
nonScope: ["Не менять текст требований, критерии, продуктовый код, profile, state и :3080; не выводить секреты"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["analysis_meta: rev 149, proven 21, errors 0, provable 46/59", "diff: R-H56..59 owner basis; R-H39/R-H40 sha 820c1604…; fingerprint 7fc911ed…", "AUTH R-H56/R-H57/R-H58/R-H59 approved true; proof R-H56/R-H59 rev 149"]
resultSummary: "Основания R-H56–R-H59 переведены на owner basis с quoteHash и draft:false; R-H39/R-H40 обновлены на текущий sha256 notes/TODO.md; fingerprint пересчитан, analysis_check ok, все шесть требований approved; после этого R-H56 и R-H59 доказаны (rev 149)."
role: BACKEND
scope: [docs/analysis/harness-evolution.json]
---

По прямой авторизации владельца «Все одобряю - можешь сделать действия за меня задним числом» в docs/analysis/harness-evolution.json: (1) для R-H56, R-H57, R-H58, R-H59 заменить черновое/предложенное основание на owner basis: source {kind:"owner", by:"owner", quote:<текущая цитата source.quote>, quoteHash: sha256(quote), capturedAt:<существующее>}, draft:false; текст, capability, критерии не менять; (2) обновить source.document.sha256 у R-H39 и R-H40 на текущий sha256 notes/TODO.md; пересчитать fingerprint записи; rev/updatedAt не менять; проверить analysis_check/analysis_meta (ok, без hand-edit) и что R-H39/R-H40/R-H56–R-H59 имеют действующее основание. Вернуть точные изменения, команды/вывод/коды, результат проверки; не менять продукт, код, state и :3080.
