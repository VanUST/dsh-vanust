---
id: TASK-609
kind: task
title: "H07 — независимый успешный прогон живого кейса (reviewer)"
status: done
revision: 8
createdAt: 2026-12-21T17:39:04.975Z
updatedAt: 2026-12-21T17:50:16.484Z
acceptance:
  - text: "Названы runId, команда, exit code, stdout/stderr и состояние кейса."
    done: false
boardId: task-mxxk774u-6tnmi3
chore: true
choreReason: "Независимый зелёный прогон живого кейса H07 после исправления панели для закрытия приёмки."
nonScope: ["Не менять продуктовый код, профиль, state, docs и :3080; не перезапускать сервер", "Не редактировать кейс и его JSON; только сохранить измеренный прогон"]
owner:
  kind: agent
  label: REVIEWER
preset: reviewer
resultEvidence: ["runId mxxk8cpl-zhlym-1, exit 0, intermediate 9, axe 0, narrow 390=390", "case_run green на :3080"]
resultSummary: "Независимый прогон живого кейса H07 выполнен: mxxk8cpl-zhlym-1, exit 0, все 9 промежуточных состояний, axe 0, narrow 390=390; выявилось отсутствие записанного красного, что затем устранено в task-mxxketpr-b1noaq."
role: REVIEWER
scope: [docs/cases/h07-panel/, docs/cases/h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne.json]
---

Выполнить на :3080 живой кейс H07 через case_run: case_get("h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne") взять актуальную revision, затем case_run({id:"h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne", expectedRevision, mode:"green"}) (команда node docs/cases/h07-panel/live.mjs). Если прогон успешен (exit 0) — кейс станет verified; проверить, что Requirements Edit/Change status не роняют панель и Case details открывается в правой колонке #ps-rail (это входит в обновлённый live.mjs). Если прогон упал — верни точный failedAt/message, exit code и stderr, ничего не меняй. Не менять продукт, кейс, JSON, профиль, state и :3080; только сохранить измеренный прогон. Верни runId, exit code, вывод, состояние кейса и что не проверено.
