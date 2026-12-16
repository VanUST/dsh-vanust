---
id: TASK-361
kind: task
title: "Z3 S3 (ARCH-SCOPE-1): document scope budget in ARCHITECTURE CT-BRIEF + glossary"
status: cancelled
revision: 6
createdAt: 2026-12-15T16:00:38.074Z
updatedAt: 2026-12-16T08:43:50.949Z
acceptance:
  - text: "docs/ARCHITECTURE.md CT-BRIEF (around line 50) and/or the orchestrator contract section states the scope budget in one or two sentences: the architect may set expectedFiles/expectedNetLines on a task before start, the brief prints the budget, task close measures the actual diff from baseCommit and prints scopeUsage without blocking, and excess routes the task to the economic review (delegate_review economy:true, closed task accepted only when scopeUsage.excess is true); the section names the own"
    done: false
  - text: "if the human-facing wording introduces a term not in docs/TERMINOLOGY.md (e.g. бидget области / scope budget), add it to the glossary with identifier, definition and human-facing wording; docs/INDEX.md dates updated if registered docs changed"
    done: false
  - text: "byte budgets respected: docs/ARCHITECTURE.md at its hard limit 24576 (replace text if needed, do not grow); `node scripts/check-documentation.mjs` exit 0; `node scripts/check-file-size.mjs` exit 0; `node scripts/check-portability.mjs` quote; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; SHORT report ≤15 lines"
    done: false
boardId: task-mxow0sir-ubkt3v
nonScope: ["no code edits", "no PLAN.md edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-SCOPEBUDGET]
role: DOCS
scope: [docs/ARCHITECTURE.md, docs/TERMINOLOGY.md, docs/INDEX.md]
---

Z3 S3 (ARCH-SCOPE-1, R-SCOPEBUDGET): document the scope budget in docs/ARCHITECTURE.md CT-BRIEF (owner taskboard measures, orchestrator renders/accepts; fields expectedFiles/expectedNetLines; brief prints budget; close prints scopeUsage without blocking; excess -> delegate_review economy:true only when scopeUsage.excess), add the term to docs/TERMINOLOGY.md if new wording, update registry dates; keep byte budget and checks green. Short report.
