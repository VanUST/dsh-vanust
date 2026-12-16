---
id: TASK-411
kind: task
title: "Fix defects: all refusal reasons, orchestrator proofRuns, make test drift, auto-resume/tombstone gaps"
status: cancelled
revision: 7
createdAt: 2026-12-16T11:03:55.035Z
updatedAt: 2026-12-16T11:17:00.263Z
acceptance:
  - text: "Finding #1 (all refusal reasons at once): in plugins/analysis/lib/analysis-service-evidence.mjs collect ALL refusal reasons across the requirements before writing (per-requirement and cross-requirement checks, lines ~90-103 and 230-291); return one refusal listing every reason instead of the first; do not weaken any check; test multiple simultaneous failures in one response"
    done: false
  - text: "Give proofRuns to the orchestrator (astra design, owner agreed): add action `prove` to the analysis_intake tool (plugins/analysis/lib/analysis-apply-tools.mjs and its schema/mount; adjust only the analysis_intake permission row of profile/cordis.patch.yml if needed) accepting proofRuns array and running the existing evidence check; the orchestrator can record proofRuns for already-closed tasks without an ARCHITECT call; test prove succeeds and bad runs return all reasons"
    done: false
  - text: "Finding #4: Makefile:176-189 — remove check-drift from `make test` (tests must not depend on the live deployment); keep it in `make verify`"
    done: false
  - text: "Product gaps for two debt requirements (exact criteria in docs/analysis/harness-workflow.json): R-AUTORESUME AC-3 — auto-resume sends the 'продолжить' message to interrupted executors (not only root followup/steer) and an unavailable session leaves the task active (plugins/state-feed/lib/auto-resume.mjs); R-CONTROL AC-2 — requirement tombstone replay: removeRequirement writes docs/analysis/.removed.jsonl; a removed requirement appears in replay as a marked deleted row (add the reader in plugins/"
    done: false
  - text: "single complete change, reuse existing code, no new dependency; do NOT touch docs/**, plugins/taskboard, plugins/orchestrator, project-state* (other tasks own them); chain headers if check-chain requires; check-file-size only via --write-baseline if needed (report); run analysis/state-feed suites and scripts (quote commands+exit codes); NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT ≤25 lines"
    done: false
boardId: task-mxq0v684-khzsqp
chore: true
choreReason: "Owner agreed the architect design and review defects: collect all refusal reasons in one response; give the orchestrator proofRuns via analysis_intake prove; remove check-drift from make test; close the two product gaps keeping R-AUTORESUME and R-CONTROL unproven."
nonScope: ["no docs/** edits", "no plugins/taskboard, plugins/orchestrator, project-state* edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 937d4a41-6772-4be2-bed8-a146bcea9981
preset: backend
reqIds: [R-CONTROL, R-AUTORESUME]
role: BACKEND
scope: ["analysis refusal/prove/state gaps, state-feed auto-resume, Makefile drift separation"]
sessions:
  - sessionId: 937d4a41-6772-4be2-bed8-a146bcea9981
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-16T11:03:27.959Z
---

Fix review defects and product gaps owned by analysis/state-feed: collect all refusal reasons in one response; add orchestrator proofRuns action (analysis_intake prove); remove check-drift from make test; implement R-AUTORESUME AC-3 and R-CONTROL AC-2 with tests. Short report with commands and exit codes.
