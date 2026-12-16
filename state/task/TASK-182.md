---
id: TASK-182
kind: task
title: "Remove the diagrams plugin and every diagram reference; keep only the owner's Excalidraw map"
status: cancelled
revision: 6
createdAt: 2026-12-14T11:46:23.089Z
updatedAt: 2026-12-15T14:42:15.415Z
acceptance:
  - text: "`plugins/diagrams/` and its tarball are gone; `plugins/inventory.json` and the profile no longer name it; every `diagram` tool grant, allow entry and registration is removed"
    done: false
  - text: "no source, test, script or persona still references the diagrams plugin or the `diagram` tool (grep quoted); gates and suites that named it are updated, not weakened"
    done: false
  - text: "`node scripts/check-portability.mjs` exits 0 after repacking what changed; the designmap plugin and the panel Excalidraw map are untouched and no agent tool can create or edit a map page"
    done: false
  - text: "no restart, no commit; quote commands with exit codes; report SHORT: ≤15 lines"
    done: false
boardId: task-mxn7i27y-n83pvm
nonScope: ["registered documentation (README, docs/, rules/) — list for DOCS", "designmap, panel Excalidraw, the map tools read-only for agents", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-DRAW]
role: BACKEND
scope: [plugins/diagrams/, plugins/cc-dsh-diagrams-0.1.10.tgz, plugins/inventory.json, profile/cordis.patch.yml, scripts/tool-surface-proof.mjs, plugins/skills/, plugins/orchestrator/, tests/]
---

Remove the diagram generator from the kit, as the owner decided: delete `plugins/diagrams/` (including layout.mjs and svg.mjs) and its tarball, its row in `plugins/inventory.json`, every `diagram` tool grant and allow entry in `profile/cordis.patch.yml`, and every reference in scripts, tests, skills and personas (grep the whole repo for `diagrams`/`diagram` in code and config). Update the gates/tests that named it (e.g. the tool-surface proof check about `diagram` not registered for the orchestrator) without weakening them. Keep the designmap plugin and the panel Excalidraw drawing untouched: the owner alone draws, and agents keep only read-only map tools. Do NOT edit registered documentation — return the exact list of doc statements that must change for the DOCS role. Run the touched suites and `check-portability` after repacking. Short report.
