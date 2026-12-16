---
id: TASK-401
kind: task
title: "NEW astra session: review what was planned, goal and requirements (27 unverified excluded as tester work)"
status: cancelled
revision: 12
createdAt: 2026-12-16T10:32:57.064Z
updatedAt: 2026-12-16T10:54:38.417Z
acceptance:
  - text: "the review runs on the astra route in a NEW session (provider openai-codex, model gpt-6.3-astra); the returned route and the final answer must come from that session (if the provider errors, report the exact error instead of answering on fallback)"
    done: false
  - text: "verify what was planned and what was done: read PLAN.md (goal, design sections, answers to notes/TODO.md, remaining work P1-P6, leftovers) and UX-PLAN.md (the UX plan the owner merged: goals, checklists); list what was planned in each, what artifact/evidence exists in the tree for each row, and what is missing or contradicted by the tree; EXCLUDE the 27 unverified requirements / their tests (that is the tester seat's work: 19 proven of 46, 27 unverified, 44 cases 37 verified 6 unverified 1 super"
    done: false
  - text: "give the verdict on the plan goal and requirements: are the planned waves/items done and do they serve the goal (one owner per rule, owner-only truth, flow through the taskboard, measured proof, panel usability, plan view); what is still missing that is NOT tester proof work (e.g. stale PLAN.md/UX-PLAN.md rows, P6 upkeep, registry drift, docs claims, open decisions); produce a concise list: DONE / OPEN (with owner and one-line action) / WRONG (artifact contradicts plan)"
    done: false
  - text: "judge the two/three non-automatable criteria and the 12 harness/kit bureaucracy findings (full list in constraints): for each finding real defect + smallest fix (owning file) vs intentional rule (rule/owner cited)"
    done: false
  - text: "read-only: no file edits; no requirement text/criteria/decisions writes (you may record an architect verdict only if the tool allows it); NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT structured ≤40 lines: (1) goal vs artifacts DONE/OPEN/WRONG, (2) UX-PLAN check, (3) three criteria recommendation, (4) bureaucracy 1-12 triage, (5) verdict"
    done: false
boardId: task-mxpzrawg-emx6q0
chore: true
choreReason: "Owner allowed a NEW astra session after the old ARCHITECT session stuck on deepseek-flash (WebSocket error PI_AI_ERROR one-way fallback) and after the codex VPN proxy was verified healthy (redshield-proxy 127.0.0.1:18080, HTTPS 200/401 through tunnel, WS 405); the review must check what was planned, the goal and the requirements and whether they were done — excluding the 27 unverified requirements/tests (tester seat work)."
nonScope: ["no file edits", "no requirement writes", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT-ASTRA
preset: architect
reqIds: [R-PLANVIEW]
role: ARCHITECT-ASTRA
scope: ["final plan/goal/requirements review in the astra session (files-only, read-only)"]
---

New astra session (openai-codex/gpt-6.3-astra, fresh session): verify what was planned (PLAN.md and UX-PLAN.md), what the goal and requirements were, and whether they are done — including the fit of artifacts, P6 upkeep state, docs/registry claims, and what non-tester work remains; exclude the 27 unverified requirements/tests (tester seat work). Also recommend on the three non-automatable criteria and triage the 12 bureaucracy findings. Read-only; short structured report.
