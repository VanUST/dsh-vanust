---
id: TASK-410
kind: task
title: "Fix #13: never truncate messages between agents (taskboard + brief refusal)"
status: cancelled
revision: 5
createdAt: 2026-12-16T11:03:52.350Z
updatedAt: 2026-12-16T11:15:17.280Z
acceptance:
  - text: "Implement astra's finding 13 design — never truncate messages between agents (owner: 'никогда не надо обрезать сообщения между агентами'): in the taskboard rules/model/service modules remove the 500-char cut on constraints, scope, results, acceptance criteria (and criteria), the 4000-char cut on objective/result and the 1000-char cut on note/reason including the history re-write; compare full text; an over-limit field is refused naming the field, actual size and limit, never sliced (files per as"
    done: false
  - text: "in the orchestrator brief (plugins/orchestrator/lib/orch-brief.mjs:179-203, orch-delegate-phase-b.mjs:229, orch-delegate-phase-c.mjs:79-81) keep maxBriefChars (default 20000) and refuse an oversize or too-many-items brief BEFORE the task is created, naming the field, actual size, limit; no task row and no child when refused"
    done: false
  - text: "tests: full delivery for 501/1001/4001 chars, identical first 500 chars, last char survives storage and brief rendering; oversize brief refused with no task created; run taskboard and orchestrator test suites and quote exit codes; keep existing tests passing; update check-file-size baseline only via --write-baseline if needed (report); update chain header lines if check-chain requires"
    done: false
  - text: "single complete change, reuse existing code, no new dependency; do not touch docs/ARCHITECTURE.md (registered doc → DOCS seat adds CT-BRIEF line); do NOT touch plugins/analysis, Makefile, project-state*, state-feed (another task owns them); NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT ≤20 lines: files changed, tests+exit codes, skipped"
    done: false
boardId: task-mxq0ush5-4zbn7j
chore: true
choreReason: "Owner-agreed design (astra review): the taskboard silently truncates messages between agents at 500 chars (rules.mjs:53-65); owner: never truncate messages between agents. Implement full-or-refuse delivery and honest brief-size refusal."
nonScope: ["no docs/** edits (DOCS seat does CT-BRIEF)", "no plugins/analysis, Makefile, project-state*, state-feed edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: a1c0af55-7ea1-4586-8952-f9c45ad65ff0
preset: backend
reqIds: [R-BRIEFCTX]
role: BACKEND
scope: ["taskboard truncation removal and orchestrator brief size refusal"]
sessions:
  - sessionId: a1c0af55-7ea1-4586-8952-f9c45ad65ff0
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-16T08:32:19.712Z
---

Fix the truncation defect #13 per the astra design: remove silent truncation of messages between agents (taskboard rules/model/service-writes/timeline + orchestrator brief size refusal before task creation), prove full delivery of long text (501/1001/4001 chars, last char survives, identical prefixes) and oversize brief refusal; tests pass. Short report.
