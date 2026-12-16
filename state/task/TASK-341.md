---
id: TASK-341
kind: task
title: "P2 (ARCH-PLANVIEW-1): panel validator v2 + plan window + chronology screen (deepseek-flash)"
status: cancelled
revision: 6
createdAt: 2026-12-15T15:07:36.491Z
updatedAt: 2026-12-15T15:16:40.755Z
acceptance:
  - text: "`validatePlan` accepts schemaVersion 2 and still 1 (v1 drawn as before); a v2 fixture loads; an unknown version is refused with the existing message"
    done: false
  - text: "new pure `src/plan-window.mjs`: given v2 projection + selection/anchor + budgets, returns the window slice — ≤8 plan items (up to 2 before anchor, anchor, rest after), ≤12 requirement nodes (only those linked by visible items), ≤80 edges; requirements linked by several visible items produce ONE node with several edges; earlier/later counts for collapsed rows; on a 2000-item fixture the window computation is < 16 ms (print measured),"
    done: false
  - text: "chronology layout in plan-graph.mjs/plan.mjs per PLAN.md:48-58: plan items as an ordered sequence by order, grouped under batch headers (batchId or 'No batch', header with item counts), card 236×72, title clamped two lines of 52 chars, status chip, 'N of M proven', planned item drawn dashed; requirements in a second column as nodes 236×72 with one edge per (item, requirement), lane offsets to avoid overlap, 'K items' badge when linked by several; selecting an item shows side details (body, verif"
    done: false
  - text: "tests: `node --test plugins/project-state-panel/test/*.test.mjs` passes; new plan-window tests include the 2000-item fixture budgets and print the measured numbers; `node plugins/project-state-panel/build-client.mjs` and `node scripts/pack-plugin.mjs --dir plugins/project-state-panel` exit 0 (version quoted); `node scripts/check-file-size.mjs` exit 0; browser proof on a temp home/port (not :3080/:3081/:3082) at 1440×900 and 390×844 both themes, axe 0 serious/critical; NEVER touch/stop :3080/:308"
    done: false
boardId: task-mxou4zh5-ki74r4
nonScope: ["no edits outside plugins/project-state-panel/", "no changes to project-state core (P1 parallel task)", "no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: DESIGNER
  sessionId: da8e272d-31e8-49bc-a94b-0ac166892b0b
preset: ux
reqIds: [R-PLANVIEW]
role: DESIGNER
scope: [plugins/project-state-panel/]
sessions:
  - sessionId: da8e272d-31e8-49bc-a94b-0ac166892b0b
    label: DESIGNER
    role: DESIGNER
    status: sleeping
    createdAt: 2026-12-15T14:17:44.188Z
---

Implement PLAN.md P2 — the panel side of ARCH-PLANVIEW-1 (R-PLANVIEW): validatePlan accepts schemaVersion 2 (and 1), a new pure plan-window module (window ≤8 items around anchor, ≤12 requirement nodes, ≤80 edges, 2000-item fixture <16 ms), and the chronology screen per PLAN.md:48-58 (ordered items grouped by batch, cards 236×72, dashed planned items, requirements column with many-to-many edges, focus side panel, cases/tasks as lists under a requirement with 'show in timeline', collapse rows 'Earlier/Later', narrow list fallback, nothing stored). Tests with printed budgets, build, pack, browser proof on a temp home/port. Never touch :3080/:3081/:3082. Short report.
