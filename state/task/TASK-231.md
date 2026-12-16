---
id: TASK-231
kind: task
title: "Block 2 seat A: M1 requirement purity, M2 plan authorship mask, G1 derived consultation"
status: cancelled
revision: 5
createdAt: 2026-12-14T14:12:40.079Z
updatedAt: 2026-12-14T14:30:50.960Z
acceptance:
  - text: "M1: a requirement whose text names an implementation choice (a file, command, tool or library name) is refused with a named reason pointing to the architect / not recorded as stated; a requirement stating product behaviour passes; one probe each way quoted"
    done: false
  - text: "M2: plan items can be proposed by the agent as draft/proposal and confirmed by the owner — the agent field mask in the analysis owner allows the proposal write while owner-only fields stay refused; the CT-PLAN contract text to change is returned verbatim for DOCS (do not edit docs/ARCHITECTURE.md)"
    done: false
  - text: "G1: the consultation gate derives escalation from the scope (files, contract, data, architecture) instead of trusting a declared flag alone; declared flag true still consults, derived signal also consults, a local edit without either does not; update the tests that asserted the flag-only rule (keep the known fixture red note) and state which parts remain"
    done: false
  - text: "analysis suite 74/74 (or quoted changes), orchestrator suite 114/115 known fixture, check-file-size exit 0, packaging 25/25 after repacking analysis and orchestrator; quote commands with exit codes; report SHORT: ≤20 lines"
    done: false
boardId: task-mxncq96b-fh43ni
nonScope: ["scripts/parse-plan and fixtures (seat B)", "plugins/taskboard and profile (seat C)", "panel sources and test-cases client.js (UX-4)", "no docs edit, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: fd1482f6-237e-4948-be37-61c45e62f297
preset: backend
reqIds: [R-INTAKE]
role: BACKEND
scope: [plugins/analysis/, plugins/orchestrator/lib/, plugins/orchestrator/test/, plugins/orchestrator/package.json, plugins/analysis/package.json]
sessions:
  - sessionId: fd1482f6-237e-4948-be37-61c45e62f297
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T14:12:13.430Z
---

Block 2 seat A — the contract amendments in the analysis owner and the orchestrator gate, in order: 2.1 M1 requirement purity (a requirement that names an implementation choice is redirected to the architect instead of recorded as stated; a product-behaviour requirement passes), 2.2 M2 plan authorship (plan items become architect-proposable — the agent field mask amended in the analysis owner — and owner-confirmable, owner-only fields stay refused; return the exact CT-PLAN sentence for docs/ARCHITECTURE.md), 2.5 G1 derived consultation (the gate derives escalation from the scope instead of trusting the declared architectureImpact flag alone; declared flag still consults, a scope-derived signal consults, a local edit does not; update the tests that asserted the flag-only rule, name what remains). Scope: plugins/analysis/ and plugins/orchestrator/lib/ plus their tests. Respect the size ratchet; repack analysis and orchestrator at the end; run the analysis suite, the orchestrator suite and check-file-size; quote commands with exit codes. Short report.
