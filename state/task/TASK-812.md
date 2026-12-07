---
id: TASK-812
kind: task
title: "Запись анализа программы «Ревью харнесса»"
status: done
revision: 3
createdAt: 2026-12-06T10:18:04.088Z
updatedAt: 2026-12-06T10:18:47.567Z
acceptance:
  - text: "analysis_read показывает rev 1, статус ready, 5 требований с capability и критериями"
    done: false
  - text: "analysis_check возвращает ok с 0 ошибок готовности"
    done: false
boardId: task-mxbou427-2s4nu6
chore: true
choreReason: "Запись анализа — основание программы, а не отдельная возможность продукта; она нужна, чтобы следующие задачи имели требование и трассировку."
inline: true
nonScope: ["Код плагинов и тесты: это предмет следующих задач", "docs/ARCHITECTURE.md: им владеет архитектор"]
resultEvidence: ["analysis_upsert harness-review → ok:true, created:true, rev:1, status:ready, readiness.ok:true, errors:0, warnings:0, counts {requirements:5, trace:5, components:5}", "reqMirror: R-1→REQ-346, R-2→REQ-347, R-3→REQ-348, R-4→REQ-349, R-5→REQ-350 (action created)"]
resultSummary: "Создана запись анализа docs/analysis/harness-review.json (rev 1, ready): 5 требований R-1…R-5 из §1–§5 HARNESS-REVIEW.md, критерии R1-AC-1…R5-AC-3, 5 компонентов, 6 данных, 3 контракта, 4 инварианта и 5 строк трассировки. Требования зеркалированы в REQ-346…REQ-350."
scope: [docs/analysis/harness-review.json]
---

Записать одну запись анализа docs/analysis/harness-review.json: пять требований из HARNESS-REVIEW.md (§1–§5), их критерии, компоненты, данные, контракты и трассировку; запись должна пройти analysis_check.
