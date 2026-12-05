---
id: TASK-684
kind: task
title: "V2 Свежие прогоны шести кейсов"
status: done
revision: 5
createdAt: 2026-12-04T08:50:04.932Z
updatedAt: 2026-12-04T16:51:24.076Z
boardId: task-mx8qti3q-v2pgx6
chore: true
choreReason: "Прогоны пяти кейсов V1 и кейса W-2 устарели: код изменился после них, закрытие отвергает их как evidence_drift. Нужны свежие прогоны на текущем дереве."
nonScope: ["Продуктовый код не менять", "Сервер не перезапускать"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["Шесть прогонов перезаписаны на текущем дереве 2026-12-04 08:50–08:57: W-3 mx8qtzy2-mcdi5-1, EX-1 mx8qu0c4-c8dyx-1, EX-2 mx8qu0nc-sgxws-1, EX-3 mx8qu0v0-nz544-1, EX-4 mx8qu16d-ys3qy-1, W-2 mx8qu3hi-3b9o7-1", "Файлы кейсов docs/cases/odin-progon-w-2/…, w-3/…, ex-1/…, ex-2/…, ex-3/…, ex-4/…json — в runs[] и lastVerified этих прогонов", "docs/analysis/init-wave3.json и init-execution.json — trace W-2, W-3 и EX-1…EX-4 ссылается на эти прогоны как на доказательство"]
resultSummary: "Шесть кейсов перепрогнаны на текущем дереве через case_run (W-3, EX-1, EX-2, EX-3, EX-4, W-2), у каждого обновились lastVerified и набор прогонов; прогоны больше не устаревшие и приняты записью анализа (W-2, W-3, EX-1…EX-4 proven)."
role: TESTER
scope: [docs/cases/]
---

Перепрогнать шесть кейсов на текущем дереве, чтобы прогоны перестали быть устаревшими.

1. Прогнать и записать через `case_run`: пять кейсов `V1` (W-3, EX-1, EX-2, EX-3) и кейс `W-2`.
2. Убедиться, что в записи кейса обновились `testHash`, `surfaceFiles` и `coveredCriterionIds`.
3. Вернуть id прогонов и покрытие по каждому кейсу — их я передам в приёмку установленной сборкой.

Ответ: id прогонов, покрытие, exit-коды. Верни сводку в задачу.
