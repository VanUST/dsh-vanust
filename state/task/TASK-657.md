---
id: TASK-657
kind: task
title: "Основание R-H31/R-H41 — актуальный sha документов"
status: done
revision: 7
createdAt: 2026-12-22T14:06:23.923Z
updatedAt: 2026-12-22T14:08:38.655Z
acceptance:
  - text: "Названы изменения, команды/вывод/коды и результат analysis_check."
    done: false
boardId: task-mxys1jy8-nk1nwe
chore: true
choreReason: "Прямое поручение владельца продолжать план: обновить устаревшее основание требований."
nonScope: ["Не менять текст требований, критерии, продуктовый код, profile, state и :3080; не выводить секреты"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["diff 2 пути: R-H31 sha c7069988… -> 40d51294…; fingerprint ee275c3b…", "analysis_meta: rev 163, errors 0, warnings 0; AUTH R-H31/R-H41 approved true", "R-H41 sha 6623bc70… оставлен без изменений"]
resultSummary: "R-H31 получил актуальный sha256 .dsh/taskboard.json и пересчитанный fingerprint; R-H41 уже указывал на актуальный notes/harness-evolution-architect.md; analysis_check ok, оба основания approved."
role: BACKEND
scope: [docs/analysis/harness-evolution.json]
---

В docs/analysis/harness-evolution.json обновить source.document.sha256 у R-H31 на текущий sha256 .dsh/taskboard.json (и у R-H41 на текущий sha256 notes/harness-evolution-architect.md, если он изменился); section и текст/критерии не менять; пересчитать fingerprint; rev/updatedAt не менять; проверить analysis_check/analysis_meta и что R-H31/R-H41 имеют действующее основание. Вернуть изменения, команды/вывод/коды; не менять продукт, state и :3080.
