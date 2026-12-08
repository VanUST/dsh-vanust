---
id: TASK-973
kind: task
title: "Перепривязать кейс R-6 к задаче реализации и перемерить"
status: done
revision: 7
createdAt: 2026-12-08T14:17:17.152Z
updatedAt: 2026-12-08T14:39:08.181Z
acceptance:
  - text: "Кейс перепривязан к task-mxc9sl38-fzk5hd (BACKEND, трассирована к R-6); после смены привязки прогон снят заново и зелёный."
    done: false
  - text: "Кейс verified; возвращён новый runId и testHash; ссылка на задачу — mxc9, не mxervert."
    done: false
  - text: "Продукт не менялся."
    done: false
boardId: task-mxes93db-mu31ok
nonScope: ["Не менять продукт, state/ и записи анализа; не перезапускать :3080."]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-6]
resultEvidence: ["case_update linkedTaskId → task-mxc9sl38-fzk5hd (rev 3 → 4 stale), green mxesach3-x7sq3-1, rev 5 verified", "case_gate: IMPLEMENTER_UNKNOWN — строки задачи mxc9 нет в .dsh/taskboard.json; прогон независим (автор/раннер tester, задача backend)"]
resultSummary: "Кейс R-6 перепривязан к задаче реализации task-mxc9sl38-fzk5hd и перемерен: зелёный mxesach3-x7sq3-1, 4/4, verified rev 5. Остаток: case_gate — IMPLEMENTER_UNKNOWN, закрытой строки задачи нет в .dsh/taskboard.json."
role: TESTER
scope: [docs/cases/, docs/cases/drivers/]
---

Перепривязать кейс R-6 к задаче реализации task-mxc9sl38-fzk5hd (BACKEND), чтобы прогон стал независимым от исполнителя, и перемерить кейс: case_update linkedTaskId (expectedRevision 3), затем case_run зелёный на текущей сборке, кейс verified. Вернуть новый runId и testHash.
