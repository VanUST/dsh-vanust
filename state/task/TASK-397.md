---
id: TASK-397
kind: task
title: "Final plan review on ASTRA (same ARCHITECT session as PLAN.md): plan, registry, 3 criteria, all 12 bureaucracy findings"
status: cancelled
revision: 6
createdAt: 2026-12-16T10:16:48.559Z
updatedAt: 2026-12-16T10:54:03.537Z
acceptance:
  - text: "the review runs on the SAME ARCHITECT session that wrote PLAN.md (TASK-331) and on the astra route (provider openai-codex, model gpt-6.3-astra) — the route field must name astra, not the deepseek-flash fallback; if the provider is unavailable say so instead of reviewing on the wrong model"
    done: false
  - text: "verdict over the whole plan and the documentation registry: for every accepted wave/row whether artifact and evidence exist; the fit/cost/debt of accepted work; judge the three named criteria — R-PLANVIEW AC-3 (design document in PLAN.md §Design / §Answers: accept by verdict or defer with reason) and R-NAV AC-2 / R-NAV2 AC-2 (behaviour kept by extractions: defer with reason or exact missing gate) — with a recommendation for the owner; the 27 unverified requirements: which have tests in tree and"
    done: false
  - text: "triage ALL 12 harness/kit bureaucracy findings (full list in constraints): for EACH give a verdict — real design defect worth fixing (with the smallest fix, one line, and the owning file) or intentional rule (with the rule/owner cited, e.g. FR6 acceptance.mjs:214-243, analysis-service-evidence.mjs:96-103, analysis-service-evidence.mjs:173-183, analysis-service-reads.mjs:290-292, scripts/check-drift.mjs, Makefile, plugins/analysis/lib/analysis-basis.mjs, plugins/taskboard/lib/disk.mjs, scripts/ch"
    done: false
  - text: "read-only: no file edits; no requirement text/criteria/decisions writes except recording the architect verdict if the tool allows it (not approved is the expected outcome given 27 unverified and pending owner decisions); NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT structured: (1) verdict + blockers, (2) three criteria recommendation, (3) bureaucracy 1-12 triage table, (4) suggested next step for the owner"
    done: false
boardId: task-mxpz6jtg-siaqkb
chore: true
choreReason: "Owner: 'Ревью именно на астре делай именно на той сессии где был сделан план. путь должен быть доступен' — the earlier final review fell back to deepseek-flash (provider-unavailable) and its bureaucracy note was truncated at item 5; redo the final review on astra in the same ARCHITECT session with the full 12-item list."
nonScope: ["no file edits", "no requirement text/criteria/decisions writes beyond the architect verdict if allowed", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["final plan review on astra in the plan's ARCHITECT session (read-only)"]
---

Final plan review on astra (openai-codex/gpt-6.3-astra) in the same ARCHITECT session that wrote PLAN.md: judge the whole plan and document registry (fit/cost/debt, 27 unverified, exact plan-completion verdict and record fields), give the owner a recommendation on the three non-automatable criteria (R-PLANVIEW AC-3; R-NAV/R-NAV2 AC-2) and on the remaining unverified requirements (prove vs defer with reason), and triage ALL 12 harness/kit bureaucracy findings. Read-only; no file edits. Short structured report.
