---
id: TASK-329
kind: task
title: "REVIEWER audit: legacy leftovers and partial migrations after the waves"
status: cancelled
revision: 7
createdAt: 2026-12-15T14:23:31.115Z
updatedAt: 2026-12-16T12:06:58.032Z
acceptance:
  - text: "a categorized list of concrete leftovers with file:line and why each is a leftover, covering at least: (a) legacy escape hatches like `legacyAttach` that bypass a gate unconditionally (the known one is being fixed separately — list any other unconditional bypass, e.g. read-only preset checks, debt exemptions, L0/ops skips applied to an existing task); (b) dead exports / unused names after removals (the known one: plugins/analysis/store.mjs:154-155 confirmSpec destructure and return — find others"
    done: false
  - text: "each finding: severity (high/medium/low), the smallest repro or grep, the file:line, and one sentence what it should become; separate confirmed findings from suspicions"
    done: false
  - text: "read-only: no code edits; no restart of :3080/:3081/:3082; no commit; report SHORT ≤40 lines, grouped, ids like L-1..L-n so the orchestrator can turn them into tasks"
    done: false
boardId: task-mxosjia0-wm1blk
chore: true
choreReason: "Owner asked to review leftover legacy/partial-migration defects after several migration rounds (attach binding gap found; papers.mjs corrupted by the W10 block insertion): find the rest before they bite."
nonScope: ["no code edits", "no restart or stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: REVIEWER
preset: reviewer
role: REVIEWER
scope: ["audit: legacy leftovers and partial migrations across the kit (read-only)"]
---

Read-only review of partial-migration and legacy leftovers after the recent waves (attach/legacyAttach gap, W10 module-block corruption in papers): find every other place where an old behaviour or shortcut survived — unconditional bypasses, dead exports/imports, stale comments/docs/schemas/prompts/tests, wrong module-block placements, duplicated rules — each with file:line, severity, smallest repro and what it should become. Numbered findings; no edits.
