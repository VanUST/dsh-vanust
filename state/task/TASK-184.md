---
id: TASK-184
kind: task
title: "Docs after the diagrams removal: counts, catalog, owner-only drawing"
status: cancelled
revision: 6
createdAt: 2026-12-14T11:57:01.413Z
updatedAt: 2026-12-14T12:10:47.444Z
acceptance:
  - text: "every listed doc spot no longer mentions the diagrams plugin, the `diagram` tool or the deleted skill; the plugin count is 29 everywhere and `node scripts/check-documentation.mjs` exits 0"
    done: false
  - text: "the architecture row and the rules keep the fact that the owner alone draws the Excalidraw map and agents have no drawing tool"
    done: false
  - text: "no other document is edited for style; quote commands with exit codes"
    done: false
boardId: task-mxn7vjvh-sf66wq
nonScope: ["no code, no tests", "no restart, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-DOC]
role: DOCS
scope: [README.md, docs/ARCHITECTURE.md, docs/GUIDE.md, PRESET-PROMPTS.md, NOTICE, rules/DEPLOYMENT.md, plugins/host-kit/README.md]
---

Update the documentation after the owner-ordered removal of the diagram generator: every live document that still names the `diagrams` plugin, the `diagram` tool, the removed skill or the old plugin count must be corrected to the tree — README.md (plugin catalog and the '30 packages' → 29 count), docs/ARCHITECTURE.md:120, docs/GUIDE.md:221, PRESET-PROMPTS.md:154, NOTICE:13/25/27-28, rules/DEPLOYMENT.md (the listed lines), and plugins/host-kit/README.md:41,44. State plainly that the only drawing surface is the owner's Excalidraw map in the panel and no agent tool creates or edits a map page. Quote `node scripts/check-documentation.mjs` with its exit code. Short report.
