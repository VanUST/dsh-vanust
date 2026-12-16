---
id: TASK-131
kind: task
title: "Fix task_wait: wake on any board change, not only the named task (R-WAIT)"
status: done
revision: 8
createdAt: 2026-12-14T09:12:48.598Z
updatedAt: 2026-12-16T10:49:18.422Z
acceptance:
  - text: "`task_wait` returns when ANY task on this chat's board changes state, not only the named one, and names which task changed and how"
    done: false
  - text: "a named task that finished still returns its result with evidence as before"
    done: false
  - text: "the wait still gives up at the timeout with the current state and does not stop the child"
    done: false
  - text: "a test or driver demonstrates a neighbour task finishing while the wait is on another task, with the exit codes"
    done: false
boardId: task-mxn215sa-tm896c
nonScope: ["no change to delegation, the board schema or the task lifecycle", "no edit to the taskboard plugin — the wait reads the board, it does not own it", "no commit, no server restart"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-WAIT]
resultEvidence: ["case_run green on the current tree: runId mxn2xftj-h05q0-1, exit 0, 8 checks pass, status verified (revision 4)", "case_gate task-mxn215sa-tm896c: ok true, checked 10, blockers [], redSource wrong-product, testHashOk true", "red mxn28df6-qk2tm-1 kept; `node --test tests/acceptance-task-wait.test.mjs` 3/3 pass exit 0", "`plugins/orchestrator/test/child-wait.test.mjs` 16/16 after; evidence metric named_wait_evidence_count=1"]
resultSummary: "`task_wait` просыпается на изменении любой задачи этой переписки и называет её в `changed`; названная задача возвращает результат и доказательства, таймаут возвращает состояние и не останавливает ребёнка. Свежий зелёный прогон mxn2xftj-h05q0-1 на текущем дереве, гейт TASK-131 чистый."
role: BACKEND
scope: [plugins/orchestrator/orchestrator.mjs, plugins/orchestrator/lib/, plugins/orchestrator/test/]
---

Fix the bug the owner reported in `task_wait`: the wait is bound to ONE task row, so a neighbouring task that finishes while the wait runs is not seen. Make the wait wake on a change of ANY task on this chat's board (a status transition or a result appearing), keep the existing behaviour for the named task, and report in the answer which task changed and how. Prove it by a test or a driver: start a wait on a slow task, finish a neighbour, show the wait returns that neighbour's change; then show a timeout still returns the current state.
