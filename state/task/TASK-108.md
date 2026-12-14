---
id: TASK-108
kind: task
title: "Prototype: English, no demo scaffolding"
status: done
revision: 5
createdAt: 2026-12-11T14:09:48.887Z
updatedAt: 2026-12-11T14:26:49.339Z
boardId: task-mxj2bjhy-dlxif8
chore: true
choreReason: "The owner asked for the prototype in English without the demonstration scaffolding: the role switch, the demo datasets and the simulated run control were only there to show how it would look."
nonScope: ["No change to the panel plugin itself", "No change to the visual system or layout"]
owner:
  kind: agent
  label: UX/UI
  sessionId: d17c6943-ec85-43f3-86f9-cc26ffbbf406
preset: ux
resultEvidence: ["node prototypes/state/verify.mjs → exit 0: 10 states, 10 axe audits with zero violations, map viewModeEnabled true (11 elements, unchanged after an attempt to edit), case dialog without a run control", "the negative control catches an unnamed button (button-name), so the audit can fail", "0 cyrillic lines in the prototype page; the states empty, loading and error are reachable through ?state=", "screenshots for plan, requirement, case dialog, document, map (normal and full screen), empty, loading, error, dark theme and 390 px width"]
resultSummary: "The prototype is English and free of the demonstration scaffolding: no role switch, no dataset selector, no simulated run, the map is read-only, and its own verify passes with ten states and ten clean axe audits."
role: UX/UI
scope: [prototypes/state/index.html]
sessions:
  - sessionId: d17c6943-ec85-43f3-86f9-cc26ffbbf406
    label: UX/UI
    role: UX/UI
    status: sleeping
    createdAt: 2026-12-11T14:09:44.799Z
---

Turn the prototype into an English page without the demonstration scaffolding: no role switch, no demo datasets, no simulated run, with the map read-only, and its own verify script still passing.
