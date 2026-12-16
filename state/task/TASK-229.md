---
id: TASK-229
kind: task
title: "UX-3: first screen, phone layout, theme, keyboard, accessibility"
status: cancelled
revision: 6
createdAt: 2026-12-14T14:03:31.662Z
updatedAt: 2026-12-14T14:30:50.296Z
acceptance:
  - text: "on a 1440×900 and a 390×844 viewport the first working row is visible without scrolling in the requirements, plan and tasks screens (the measured offsets in UX-PLAN.md's table are the target: metrics and explanation above a section removed, update time and event number moved into details; the plan keeps the current stage and filters with results and no empty zero summaries without an action)"
    done: false
  - text: "case library on a 390-wide screen shows either the list or the card (not both), «К списку» returns to the selected case, filters other than search and status collapse; the separate taskboard on a phone starts from the list, the roles list collapses, long role names wrap, and columns scroll inside the board instead of the page"
    done: false
  - text: "the panel no longer stores its own theme or writes `document.body`: colors, fonts and button states are inherited from the harness including a theme switch while the page is open; keyboard: Escape in a dialog returns focus to the invoking button, arrow keys keep focus on the selected tab, a form focuses its first field and on refusal the first field with the error"
    done: false
  - text: "accessibility: the axe `definition-list` structure on five screens and the low-contrast «Доказано» status are fixed (ordinary links with a name and a number; status always in words with a compliant contrast); an axe run reports no serious or critical violations"
    done: false
  - text: "clients are rebuilt from source, panel and taskboard/test-cases suites pass, check-portability exits 0 after repacking, check-file-size exits 0; quote commands with exit codes; report SHORT: ≤20 lines"
    done: false
boardId: task-mxncevoe-akmr0a
nonScope: ["UX-4 plan edits and owner CRUD, UX-5 load/release — later slots", "no data-loading changes, no projection format change", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-UX]
role: BACKEND
scope: [plugins/project-state-panel/src/, plugins/project-state-panel/package.json, plugins/taskboard/client/, plugins/taskboard/package.json]
---

UX-3 (UX-PLAN.md stage 3, R-UX): fix the first screen and the keyboard/theme/accessibility rows of UX-PLAN.md. (1) Requirements: remove the common metrics and the explanation above each section (page-view.mjs:172-197), move the update time and event number into details; plan: keep the current stage and filters with results, do not render six zero metrics as text/buttons; case library on a phone: show the list or the card, never both, «К списку» returns to the selected case, collapse filters other than search and status; separate taskboard on a phone: start from the list, collapse the roles list, wrap long role names, scroll columns inside the board. (2) Theme: remove the panel's own theme store and its write to document.body; inherit harness colors, fonts and button states, including a live theme switch. (3) Keyboard: Escape closes a dialog and returns focus to the invoking button; arrow keys keep focus on the selected tab; a built-in form focuses its first field and on refusal the first field with the error. (4) Accessibility: replace the definition-list metric block (helpers.mjs:14-21) with ordinary links (name + number); status is always written in words and «Доказано» contrast fixed. Rebuild clients from source, run the panel suite (and taskboard if its client changed), repack and prove check-portability and check-file-size exit 0. Short report.
