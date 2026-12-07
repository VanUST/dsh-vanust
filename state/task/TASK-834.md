---
id: TASK-834
kind: task
title: "Свежие прогоны трёх кейсов после перепаковки analysis 0.1.46"
status: done
revision: 6
createdAt: 2026-12-06T14:39:33.087Z
updatedAt: 2026-12-06T15:05:57.950Z
acceptance:
  - text: "Три кейса перезапущены на текущем дереве: osnovanie, nezavisimyy, r-5; каждый exit 0, статус verified, CASE_SUMMARY называет свои критерии"
    done: false
  - text: "Приведены новые runId и число проверок по каждому"
    done: false
  - text: "Ничего не изменено, кроме артефактов прогонов; сервер не перезапускался"
    done: false
boardId: task-mxby6igo-g6h5f3
nonScope: ["Кейсы и драйверы", "Продуктовый код", "state/, docs/analysis/"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-346, REQ-347, REQ-350]
resultEvidence: ["case_run osnovanie, run mxby6rh4-79l6e-1: exit 0, 13/13, verified rev 7", "case_run nezavisimyy, run mxby6vxq-w7ie7-1: exit 0, 10/10, verified rev 7", "case_run r-5, run mxby71gc-l0rem-1: exit 0, 8/8, verified rev 7"]
resultSummary: "Три кейса перезапущены после перепаковки analysis 0.1.46: все exit 0, verified, критерии названы; кейсы, драйверы и продукт не менялись."
role: TESTER
scope: [docs/cases/]
---

Перезапустить три кейса приёмки, устаревших после перепаковки записи анализа: osnovanie (R1-AC-1..3), nezavisimyy (R2-AC-1..4, R5-AC-2) и r-5 (R5-AC-1..3). Вернуть новые runId, коды возврата и статусы.
