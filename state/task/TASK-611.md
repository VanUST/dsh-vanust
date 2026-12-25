---
id: TASK-611
kind: task
title: "H07 — успешный прогон после красного (reviewer)"
status: cancelled
revision: 6
createdAt: 2026-12-21T17:42:32.289Z
updatedAt: 2026-12-21T17:50:14.663Z
acceptance:
  - text: "Названы runId, команда, exit code, stdout/stderr, статус кейса, lastVerified и case_gate."
    done: false
boardId: task-mxxkbo0l-tyaqyh
chore: true
choreReason: "Повторный зелёный прогон живого кейса H07 после красного на прошлой версии для подтверждения кейса."
nonScope: ["Не менять продуктовый код, профиль, state, docs и :3080; не перезапускать сервер", "Не редактировать кейс и его JSON; только сохранить измеренный прогон"]
owner:
  kind: agent
  label: REVIEWER
  sessionId: 8f49ef26-76bf-4a0d-a6f3-41fb16719845
preset: reviewer
role: REVIEWER
scope: [docs/cases/h07-panel/, docs/cases/h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne.json]
sessions:
  - sessionId: 8f49ef26-76bf-4a0d-a6f3-41fb16719845
    label: REVIEWER
    role: REVIEWER
    status: sleeping
    createdAt: 2026-12-21T15:25:22.327Z
---

Выполнить на :3080 повторный зелёный прогон живого кейса H07 через case_run после записанного красного mxxkahec-prme8-1: case_get("h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne") взять актуальную revision (должна быть 9 после красного), затем case_run({id:"h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne", expectedRevision, mode:"green"}) (команда node docs/cases/h07-panel/live.mjs, timeout 300000). Если exit 0 — прочитай case_get и case_gate по id и верни: runId, exit code, вывод, статус кейса (должен стать verified), lastVerified и причины case_gate. Если упал — верни точный failedAt/message/exit code/stderr, ничего не меняй. Не менять продукт, кейс, JSON, профиль, state и :3080; не перезапускать сервер. Верни команды, вывод, коды и что не проверено.
