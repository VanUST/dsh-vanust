---
id: TASK-324
kind: task
title: "UX/UI round (deepseek-flash): graph spec + visual system on panel 0.1.142"
status: cancelled
revision: 11
createdAt: 2026-12-15T14:18:10.678Z
updatedAt: 2026-12-15T15:07:36.735Z
acceptance:
  - text: "the graph follows the spec: left vertical spine of plan items in their order, columns to the right for requirements, cases and tasks (56 px between columns, 16 px between nodes); nodes 224×80 with 10 px padding, shape and colour by kind (plan item radius 12 + accent; requirement radius 4 + #FFB020; case radius 12 with a round marker + #A3E635; task radius 6 with a square marker + #38BDF8); inside id (12 px), title (13/18, max two lines, truncated with full title in details), one status chip; sol"
    done: false
  - text: "visual system aligned to the Tasks list (vertical rows): type 16/22 heading, 12/18 row, 13/18 semibold title, 11/16 captions; spacing 4/8/12/16/24; row = status 104 px → id+title → actions; 1 px divider, group = 3 px bar + name with count, 16 px between groups; shared chips 24 px high, 6 px gap; kind by chip colour, state by text and --ps-ok/--ps-warn/--ps-bad/--ps-muted; explanations moved into details; do NOT change the type-colour owner (core.mjs), tokens owner (styles/base.mjs), data sources"
    done: false
  - text: "browser acceptance on 1440×900 and 390×844 both themes: all ten checklist items pass (plan without duplicated requirement list and no node twice; requirement quick actions; edit form not overlapping at 100 % and 200 % zoom; Cases grouped and separated; Documents manual registration incl. repeat path / bad dates; Import gap ≥10 px; no Project summary anywhere; filters Search/Status/Order/Reset without duplicates; graph branching/shared nodes/long names/keyboard; cancelled/done show steps or '—' w"
    done: false
  - text: "tests: `node --test plugins/project-state-panel/test/*.test.mjs` passes; build client and pack panel exit 0 (new version quoted); check-file-size exit 0; check-portability 25/25; run the browser proof on a temporary home/port (e.g. DSH_HOME=/tmp/proof-home, port 3082) — NEVER touch, stop or restart the :3080 harness or the :3081 instance; save screenshots under /tmp; report SHORT ≤25 lines"
    done: false
boardId: task-mxosd79y-8bbm8v
nonScope: ["no edits outside plugins/project-state-panel/", "no registry/docs/data writes", "no stop/restart of :3080 or :3081, no kit-update, no commit"]
owner:
  kind: agent
  label: DESIGNER
preset: ux
reqIds: [R-UXFEEDBACK]
role: DESIGNER
scope: [plugins/project-state-panel/]
---

UX/UI round on the state panel after TASK-321: apply the design specification to the plan graph and the panel visual system (nodes/edges/layout/zoom/keyboard/list fallback; type scale, spacing, chips, colour roles, grouping like the Tasks list), keep the owner's nine points and the progress fix working, and prove the ten-point browser checklist at 1440×900 and 390×844 in both themes with axe 0 serious/critical. Role DESIGNER with preset ux on deepseek-flash (design must not go to gpt-6.3-astra). Never touch :3080 or :3081. Short report.
