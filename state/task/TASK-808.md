---
id: TASK-808
kind: task
title: "Панель: human-дельта и группа Remaining"
status: done
revision: 5
createdAt: 2026-12-05T20:30:30.651Z
updatedAt: 2026-12-05T20:34:32.228Z
boardId: task-mxav93xo-62x4d5
nonScope: ["plugins/analysis/, plugins/project-state/lib/coverage.mjs, views.mjs — не менять", "docs/cases/drivers/panel-item2.mjs — не менять", "state/, сервер :3080, профиль"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 54d37775-0fe8-4048-af32-779ad9136b59
preset: backend
reqIds: [REQ-326, REQ-327]
resultEvidence: ["node docs/cases/drivers/panel-item2.mjs → 14 PASS / 0 FAIL, exit 0; прежде 12/14 exit 1", "PASS P-1 human delta; PASS criterion change :: ITEM2-1 is under Remaining · 1", "node scripts/test-all.mjs --only project-state-panel → 9/9, exit 0", "Изменён только plugins/project-state-panel/client.js"]
resultSummary: "Оба дефекта панели исправлены: human-дельта видна, unverified без зеркала REQ — в Remaining. Драйвер 14/14 exit 0, тесты панели 9/9."
role: BACKEND
scope: [plugins/project-state-panel/client.js]
sessions:
  - sessionId: 54d37775-0fe8-4048-af32-779ad9136b59
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Починить два дефекта панели, найденные пунктом 2 ревью: (1) human-дельта записи анализа не рендерится в строке/карточке требования, потому что analysisRequirementRows не кладёт human в строку; (2) требование unverified без зеркала REQ попадает в Unrecognized status вместо Remaining. Драйвер panel-item2 после починки должен дать 14/14.
