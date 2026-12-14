---
id: TASK-063
kind: task
title: "W6-T1: only the docs role writes registered documents"
status: done
revision: 6
createdAt: 2026-12-11T09:51:48.238Z
updatedAt: 2026-12-11T09:54:04.931Z
boardId: task-mxit3u0k-729oot
chore: true
choreReason: "PLAN.md W6-T1: any preset can write the registered documents today, so the docs rule exists only in prose and one agent can rewrite the architecture it is judged by."
nonScope: ["No change to the case library, the taskboard or the analysis plugin", "No profile edit, no docs content edit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["probe through the write listener: docs/ARCHITECTURE.md refused for orchestrator, backend, tester and architect with DOCS_OWNER naming the path, the docs preset and notes/; allowed for docs", "docs refused on plugins/analysis/analysis.mjs and on docs/analysis/probe.json; designmap/pages/a.excalidraw refused for docs and backend; notes/scratch.md allowed for all five presets; tests/probe.test.mjs allowed for tester", "the registry is read from docs/INDEX.md: nine registered documents listed, no hand-kept list in the guard", "node --test plugins/proof-guard/test/*.test.mjs → 14 pass, 0 fail, exit 0"]
resultSummary: "The documentation rule is mechanical: a registered document is writable only by the docs preset, refused before the tool runs with a message naming the path, the docs preset and notes/; docs is refused on product code and on design-map pages, and notes/ is open to everyone."
role: BACKEND
scope: [plugins/proof-guard/proof-guard.mjs]
---

Make the documentation rule real: the guard refuses every preset but docs on a registered document, before the tool runs, naming the path, the docs preset and notes/; docs may write the registered set but not product code and not the design map; notes/ stays open to everyone. Prove with one quoted refusal per preset.
