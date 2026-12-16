---
id: TASK-284
kind: task
title: "R-UXPOLISH: panel UI bugs, English, model+budget, clear plan screen, quick actions, style, performance"
status: cancelled
revision: 6
createdAt: 2026-12-15T11:17:22.768Z
updatedAt: 2026-12-15T13:03:33.806Z
acceptance:
  - text: "ALL panel text in English (labels, buttons, dates formatted in English, empty states, tooltips) — no mixed Russian/English anywhere; the panel tests that assert UI strings updated to the English labels; a sweep of the panel source shows no Cyrillic user-facing text left"
    done: false
  - text: "each task row in the tasks view shows the agent's model WITH its reasoning budget next to it (e.g. `deepseek-flash-high` / `gpt-6.3-astra-xhigh`), provider and exact budget in the title; where no route was recorded show the model alone or 'not measured' — never a misleading value"
    done: false
  - text: "the plan screen becomes a clear state-first view: a compact summary of what is done / checked / remaining (and blocked), rows without walls of text, details (criteria, evidence, runs, trace) opened on demand in the drawer/inline expansion; quick actions for requirement, plan and case items sit next to the item (open/edit/confirm/change status/view evidence) and do not require scrolling through everything"
    done: false
  - text: "information is portioned: first level is a one-line state and the action, second level the reason and the counter, third level the details on open; the page no longer dumps everything at once"
    done: false
  - text: "visual polish: consistent spacing rhythm and padding balance, readable hierarchy, smooth transitions for opening/closing/hover without jank (respect prefers-reduced-motion); no layout clipping at 1440×900 and 390×844 in both themes (the Documents screen's clipped right column and date language from the owner's screenshot fixed)"
    done: false
  - text: "performance: opening a plan item or task detail has no noticeable lag — measure the cause and the before/after (e.g. time from click to detail rendered; avoid re-reading record files on every click — cache or prefetch), quote the numbers; `node --test plugins/project-state-panel/test/*.test.mjs` and the two label tests pass, client rebuilt, plugin packed (0.1.135 -> 0.1.136 or later), check-file-size and check-portability exit 0; Chromium check on a project copy with screenshots at 1440×900 and"
    done: false
boardId: task-mxolx53e-fyfwik
nonScope: ["no service or storage contract change; no new data store", "no restapi behavior change beyond the panel's own UI", "no restart :3080, no commit"]
owner:
  kind: agent
  label: UX/UI
preset: ux
reqIds: [R-UXPOLISH]
role: UX/UI
scope: [plugins/project-state-panel/, plugins/project-state/test/panel-proof-return.test.mjs, plugins/taskboard/test/panel-navigation.test.mjs]
---

R-UXPOLISH — rework the panel UI from the owner's feedback on the installed 0.135: (1) fix display bugs (mixed Russian/English text and dates, clipped columns; full English everywhere); (2) show model + reasoning budget next to each other in tasks; (3) turn the plan screen into a clear state-first view — what is done, checked, remaining, blocked — with details on demand and quick actions for requirements/plan/cases near each item; (4) portion the information (summary → reason → details on open); (5) visual polish: spacing balance, hierarchy, smooth transitions without jank, reduced-motion respected; (6) find and fix the lag when opening a plan item or task detail and quote before/after numbers. Update the two panel label tests to English, rebuild the client, pack the plugin, keep all tests and gates green, verify in Chromium on a project copy with screenshots at 1440×900 and 390×844 in both themes and axe. Short report.
