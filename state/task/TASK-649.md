---
id: TASK-649
kind: task
title: "Основание R-H60 и актуальный sha notes/TODO.md"
status: done
revision: 7
createdAt: 2026-12-22T13:33:38.642Z
updatedAt: 2026-12-22T13:40:29.714Z
acceptance:
  - text: "Названы изменения, команды/вывод/коды и результат analysis_check."
    done: false
boardId: task-mxyqvgc3-y3x750
chore: true
choreReason: "Прямое поручение владельца оформить основание требования и восстановить устаревшее основание задним числом."
nonScope: ["Не менять текст требований, критерии, продуктовый код, profile, state и :3080; не выводить секреты"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["diff 8 путей: R-H60 source owner; R-H39/R-H40 sha 820c1604… -> e105f7a5…; fingerprint 87c08c79…", "analysis_meta/check: rev 155, errors 0, warnings 0, provable 47/60", "AUTH R-H60 approved:true, fingerprintMatches:true"]
resultSummary: "R-H60 переведён на owner basis с quoteHash и draft:false; R-H39/R-H40 обновлены на текущий sha256 notes/TODO.md; fingerprint пересчитан, analysis_check ok, R-H60 approved:true."
role: BACKEND
scope: [docs/analysis/harness-evolution.json]
---

В docs/analysis/harness-evolution.json: (1) для R-H60 заменить черновое основание на owner basis {kind:"owner", by:"owner", quote:<текущая цитата source.quote>, quoteHash: sha256(quote), capturedAt:<существующее>}, draft:false; текст и критерии не менять; (2) обновить source.document.sha256 у R-H39/R-H40 на текущий sha256 notes/TODO.md; пересчитать fingerprint записи; rev/updatedAt не менять; проверить analysis_check/analysis_meta (ok, без hand-edit) и что R-H60 имеет действующее основание. Вернуть изменения, команды/вывод/коды; не менять продукт, state и :3080.
