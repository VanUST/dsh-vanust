---
id: TASK-407
kind: task
title: "Astra review: bureaucracy findings 5–12 delivered + design fix for 500-char silent truncation"
status: cancelled
revision: 9
createdAt: 2026-12-16T10:54:37.295Z
updatedAt: 2026-12-16T11:43:20.410Z
acceptance:
  - text: "triage findings 5–12 (already delivered individually in constraints, each below 500 chars so the taskboard must not cut it): for EACH — real design defect worth fixing (smallest fix one line + owning file) or intentional rule with citation (FR6 acceptance.mjs:214-243, analysis-service-evidence.mjs:96-103/173-183, analysis-service-reads.mjs:290-292, scripts/check-drift.mjs, Makefile, analysis-basis.mjs, taskboard/lib/disk.mjs, rules.mjs:53-65, profile/cordis.patch.yml, role-model)"
    done: false
  - text: "design the fix for finding 13 (never truncate messages between agents): read plugins/taskboard/lib/rules.mjs:53-65 and the brief/task renderer path; state what exactly truncates (field, limit, call sites) and propose the smallest complete design that carries the full text between agents (refuse on oversize instead of cutting, or a limit that fits a whole item/task note/brief; what happens to existing long rows), with the owning file(s) and the check that keeps it true; note that the brief itself"
    done: false
  - text: "read-only: no file edits; no requirement writes; no restart/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT ≤30 lines: triage table 5–12 (defect+fix / intentional+citation), then the truncation fix design"
    done: false
boardId: task-mxq0jl7j-t104tz
chore: true
choreReason: "Owner: the earlier bureaucracy list reached the architect only up to item 4 because the taskboard silently truncates lines at 500 chars (rules.mjs:53-65); never truncate messages between agents — resend findings 5–12 individually and have the architect design the fix for the truncation defect too."
nonScope: ["no file edits", "no requirement writes", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT-ASTRA
preset: architect
role: ARCHITECT-ASTRA
scope: ["astra review report resend: findings 5-12 triage + truncation design (read-only)"]
---

Continue the astra session review with the truly remaining bureaucracy findings 5–12 (each delivered as its own under-500-char line) and design the fix for the new defect 13: the taskboard silently truncates lines at 500 chars (rules.mjs:53-65) — never truncate messages between agents. Triage 5–12 (real defect + smallest fix + owning file vs intentional rule with citation) and give the truncation-fix design. Read-only; short report.
