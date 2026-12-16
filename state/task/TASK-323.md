---
id: TASK-323
kind: task
title: "UX/UI design spec: plan graph + panel visual system (read-only, feeds next round)"
status: cancelled
revision: 6
createdAt: 2026-12-15T14:07:12.698Z
updatedAt: 2026-12-15T14:17:19.500Z
acceptance:
  - text: "a concrete visual specification with numbers and tokens, not prose: (1) the plan graph view — node shapes/sizes/colours by kind (plan item, requirement, case, task), what each node shows (id + short title + one status chip), edge styles and labels, layout/orientation (where the spine is, how requirement→case→task hangs off a plan item), collision/overflow handling, legend, min zoom/pan/ok click targets, focus order and keyboard access, what collapses or hides, the narrow-screen (390 px) fallback"
    done: false
  - text: "the proposal says what the implementing seat changes in the existing panel files (names the modules/screens) and what it must NOT change (tokens owner, tests); read-only report — no code edits; ≤40 lines but complete; this feeds the UX/UI-led next round after the BACKEND mechanics land"
    done: false
boardId: task-mxorzifb-jautfu
chore: true
choreReason: "Owner asked why UX/UI is rarely used for interface work; restoring the role with a read-only design specification for the next panel round (graph view + visual system), while BACKEND finishes the mechanics of TASK-321."
nonScope: ["no code or file edits", "no restart or stop of :3080, no kit-update, no commit"]
owner:
  kind: agent
  label: UX/UI
  sessionId: 976ae15b-ee97-457b-9600-6bd80c957e69
preset: ux
role: UX/UI
scope: ["design report: panel visual system + plan graph specification (read-only)"]
sessions:
  - sessionId: 976ae15b-ee97-457b-9600-6bd80c957e69
    label: UX/UI
    role: UX/UI
    status: sleeping
    createdAt: 2026-12-15T09:47:56.567Z
---

UX/UI design specification for the panel's next round (read-only report): define the plan graph visualisation (node kinds/shapes/colours, edge styles, layout and orientation, interaction, legend, narrow-screen fallback) and the panel visual system aligned with the Tasks list (type scale, spacing, chips, colour roles, separators, less text), plus a browser acceptance checklist for the owner's nine UI points and the cancelled-task progress cell bug. Concrete numbers and tokens; name the files to change; no edits.
