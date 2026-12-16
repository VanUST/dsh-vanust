---
id: TASK-230
kind: task
title: "UX-4: plan and requirement path, stage CRUD if supported, documents and map screens"
status: cancelled
revision: 5
createdAt: 2026-12-14T14:11:01.085Z
updatedAt: 2026-12-14T14:30:50.881Z
acceptance:
  - text: "the owner reaches from one screen: stage → requirement → case → run, and back from run to requirement to stage; a requirement card shows criteria, cases and runs, the owner basis and the reason it is proven or not, with links to its tasks, decisions and documents"
    done: false
  - text: "the plan screen keeps the two levels (stage → requirements) and groups by meaning, with search and collapsible groups and «Без этапа» when there are many requirements, and no forced groups for a few; if the plan service already stores stages the owner can create, rename, move and delete a stage (delete offers moving requirements or leaving them without a stage; linked records are never deleted), otherwise the screen shows initiatives under their real name and reports the missing service capabili"
    done: false
  - text: "records without capability, links or basis are shown with what is missing (not hidden); changing a criterion shows affected cases and evidence and keeps the ids of unchanged criteria; the documents screen shows purpose, owner, review date and the review reason from the registry, links from a requirement card land on the right section, and the map screen stays Excalidraw owner-only (drawing never changes project state)"
    done: false
  - text: "clients rebuilt from source, panel and test-cases suites pass, check-portability exits 0 after repacking, check-file-size exits 0; quote commands with exit codes; report SHORT: ≤20 lines"
    done: false
boardId: task-mxncokm7-v6l7ev
nonScope: ["UX-5 load/release measurement — later slot", "no new backend service, no projection schema change", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: d702340c-f570-4b69-9274-e8d042f711e3
preset: backend
reqIds: [R-UX]
role: BACKEND
scope: [plugins/project-state-panel/src/, plugins/project-state-panel/package.json, plugins/test-cases/client.js, plugins/test-cases/package.json]
sessions:
  - sessionId: d702340c-f570-4b69-9274-e8d042f711e3
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T13:46:42.997Z
---

UX-4 (UX-PLAN.md stage 4, R-UX): the working path through the panel. Two levels stage → requirement with grouping by meaning (search and collapsible groups and «Без этапа» when there are many; no forced groups for a few); a requirement card shows criteria, cases and runs, the owner basis and the reason it is proven or not, with links to its tasks, decisions and documents; from a run back to its requirement and stage. Stage create/rename/move/delete only if the plan service already stores stages — check first; if it does not, show initiatives under their real name and report the missing capability as a finding instead of inventing a store. Records without capability, links or basis stay visible with what is missing; a criterion change shows affected cases and evidence and keeps unchanged criterion ids; the documents screen shows purpose, owner, review date and the review reason from the registry and a requirement card's link lands on the right section; the map stays Excalidraw owner-only. Rebuild clients from source, run the suites, repack and prove check-portability and check-file-size exit 0. Short report.
