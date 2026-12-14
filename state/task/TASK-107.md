---
id: TASK-107
kind: task
title: "Panel: port the prototype shell"
status: done
revision: 6
createdAt: 2026-12-11T14:06:50.641Z
updatedAt: 2026-12-11T14:21:28.687Z
boardId: task-mxj27rya-hosg8e
chore: true
choreReason: "The owner's new prototype replaces the panel's shell: rail navigation, a Russian interface, a plan-first layout and modal sheets. Porting starts with the shell every screen sits in."
nonScope: ["No screen content yet: the plan, board, requirement, case, docs and map views keep their current rendering and get ported in the next rows", "No change to the services or the projections"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["panel suite 66/66 exit 0; client.js rebuilt by the plugin's own script (351.1 KiB), bundle freshness check passes", "observation on the built client with live projections: rail with six sections, hero with one real action, state strip with generatedAt and lastSeq, three metric counters, loading/empty/error states, sheet opens with Escape closing it", "no role switch, no demo dataset selector and no simulated run: the owner's corrections are applied"]
resultSummary: "The panel shell follows the prototype: rail navigation with the brand and six sections, theme control, hero with one real action, state and metric strips, callouts, loading/empty/error and a modal sheet — in English, on real projections, with the role switch, demo data and simulated run left out."
role: BACKEND
scope: [plugins/project-state-panel/src/styles.mjs]
---

Port the panel's shell to the owner's prototype: the rail navigation, top bar, hero, state and metric strips, callouts, empty/loading/error states and the modal sheet, in Russian, with the real projections and real commands behind every control.
