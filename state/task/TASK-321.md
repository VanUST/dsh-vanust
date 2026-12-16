---
id: TASK-321
kind: task
title: "R-UXFEEDBACK: panel round — plan graph, quick actions, style, documents, import, filters, Progress bug"
status: cancelled
revision: 6
createdAt: 2026-12-15T13:54:42.851Z
updatedAt: 2026-12-15T14:17:19.015Z
acceptance:
  - text: "the owner's nine points are implemented and each has a check: (1) the Plan screen no longer repeats the requirements list; (2) requirement rows/cards have visible quick actions (open, edit, confirm draft, cases, change status); (3) the requirement card/edit form has no overlapping or clipped elements (chips and title, action row, editor text, 'Add criterion' button — see the owner's screenshot: chips overlap the heading, buttons overlap chips, the form is clipped at the right); (4) style: less c"
    done: false
  - text: "also: cancelled/done tasks show no 'N idle' progress (only step count if any, otherwise '—'); 'N idle' only for open statuses"
    done: false
  - text: "tests: `node --test plugins/project-state-panel/test/*.test.mjs` passes; `node plugins/project-state-panel/build-client.mjs` and `node scripts/pack-plugin.mjs --dir plugins/project-state-panel` exit 0 (new version quoted); `node scripts/check-file-size.mjs` exit 0 and `node scripts/check-portability.mjs` 25/25 exit 0; browser proof on a copy/other port: 1440×900 and 390×844 both themes, axe 0 serious/critical, screenshots saved; OWNER RULE: never touch or restart the :3080 harness; report SHORT"
    done: false
boardId: task-mxorjeil-fr0141
nonScope: ["no edits outside plugins/project-state-panel/", "no changes to the analysis record or docs", "no restart or stop of :3080, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 3b050501-d38a-46eb-8e35-887a0c6cfb9c
preset: backend
reqIds: [R-UXFEEDBACK]
role: BACKEND
scope: [plugins/project-state-panel/]
sessions:
  - sessionId: 3b050501-d38a-46eb-8e35-887a0c6cfb9c
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T13:54:34.017Z
---

Implement the owner's UI feedback on the state panel (R-UXFEEDBACK): plan without the duplicated requirements list; quick actions for requirements; fix the requirement card/edit layout bugs; restyle toward the Tasks list (grouping, colours, less text); manual document registration on Documents; fix Import Markdown layout; remove the Project summary block everywhere; simplify/unify the requirements filters; add a graph view of the plan (nodes for plan items/requirements/cases/tasks, edges, clear orientation, click detail, list fallback on narrow screens); and hide the 'N idle' progress on cancelled/done tasks. Keep tests/build/pack/gates green; browser proof on a copy/other port at 1440×900 and 390×844 both themes with axe 0. NEVER touch :3080. Short report.
