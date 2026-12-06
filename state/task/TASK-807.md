---
id: TASK-807
kind: task
title: "Драйвер панели: два падающих утверждения"
status: done
revision: 4
createdAt: 2026-12-05T20:25:53.537Z
updatedAt: 2026-12-05T20:30:34.858Z
boardId: task-mxav3jor-iyb85g
chore: true
choreReason: "Пункт 2 ревью нашёл два дефекта панели (человеческая дельта не рендерится; unverified без зеркала REQ в Unrecognized status); прежде чем чинить, нужны падающие утверждения в драйвере — red до fix."
nonScope: ["plugins/ — не менять", "state/, docs/analysis живого проекта — не менять", "Живой :3080"]
owner:
  kind: agent
  label: TESTER
  sessionId: 87838d3d-9200-4ac0-b723-0e418f2b4418
preset: tester
reqIds: [REQ-326, REQ-327]
resultEvidence: ["node docs/cases/drivers/panel-item2.mjs → exit 1, PASS=12 FAIL=2, три прогона одинаково", "FAIL P-1 human delta: the requirement row and card do not show the human delta; missing: What ITEM2-1 is; Why ITEM2-1 matters; In work; Owner input for ITEM2-1", "FAIL criterion change: ITEM2-1 is under Unrecognized status · 1; expected Remaining; sections: Proven · 1 | Unrecognized status · 1", "client.js hash ef00199c… не менялся; драйвер дополнен, шапка называет установку React и порт"]
resultSummary: "Драйвер дополнен двумя утверждениями и снял красный на текущей панели: 12 PASS / 2 FAIL, exit 1; оба падения называют дефекты (human-дельта не рендерится; unverified в Unrecognized status вместо Remaining). Продуктовый код не тронут."
role: TESTER
scope: [docs/cases/drivers/panel-item2.mjs, .tmp/panel-item2/]
sessions:
  - sessionId: 87838d3d-9200-4ac0-b723-0e418f2b4418
    label: TESTER
    role: TESTER
    status: sleeping
---

Дополнить браузерный драйвер panel-item2.mjs двумя утверждениями на найденные дефекты панели и снять красный: человеческая дельта записи анализа должна быть видна в строке/карточке требования, а требование с изменённым критерием — попадать в группу Remaining, не в Unrecognized status. На текущей панели оба утверждения падают; починка — отдельная задача BACKEND.
