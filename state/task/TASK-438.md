---
id: TASK-438
kind: task
title: "Windows W-7 docs: unify home description (~/.dsh + DSH_HOME, legacy ~/.npm/dsh)"
status: cancelled
revision: 5
createdAt: 2026-12-16T12:10:46.358Z
updatedAt: 2026-12-16T12:17:34.507Z
acceptance:
  - text: "W-7 docs sync after the home decision: canonical home is ~/.dsh with DSH_HOME override; ~/.npm/dsh stays as legacy alias (fallback when ~/.dsh has no profiles); update rules/DEPLOYMENT.md:12 and docs/GUIDE.md:337-338 (and any other docs/ mention of ~/.npm/dsh as the default) so they name ~/.dsh + DSH_HOME and the legacy note; start.ps1 is edited by BACKEND, not you"
    done: false
  - text: "verify: `node scripts/check-documentation.mjs` exit 0; a link check on changed docs 0 dead; `node scripts/check-file-size.mjs` exit 0; docs/ARCHITECTURE.md untouched (≤24576 B); docs/INDEX.md untouched unless you add a registry note (prefer not); only rules/DEPLOYMENT.md and docs/GUIDE.md edited; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT ≤10 lines: lines changed, exit codes"
    done: false
boardId: task-mxq39kd5-dndq2k
chore: true
choreReason: "Owner agreed to the Windows fixes; W-7 requires the docs (DEPLOYMENT.md, GUIDE.md) to state the unified home: ~/.dsh canonical with DSH_HOME override, ~/.npm/dsh legacy alias."
nonScope: ["no code/scripts edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: DOCS
  sessionId: 0b6cd3d0-34f1-4e4e-a4ca-836f4e1551d1
preset: docs
reqIds: [R-DOCTRUTH]
role: DOCS
scope: [rules/DEPLOYMENT.md, docs/GUIDE.md]
sessions:
  - sessionId: 0b6cd3d0-34f1-4e4e-a4ca-836f4e1551d1
    label: DOCS
    role: DOCS
    status: sleeping
    createdAt: 2026-12-14T08:53:39.041Z
---

Sync docs with the unified home rule (W-7): rules/DEPLOYMENT.md and docs/GUIDE.md name ~/.dsh as canonical, DSH_HOME override, ~/.npm/dsh legacy alias; checks green. Short report.
