---
id: TASK-417
kind: task
title: "DOCS: CT-BRIEF rule — full delivery or refusal, never truncate; orchestrator proofRuns"
status: cancelled
revision: 6
createdAt: 2026-12-16T11:16:36.352Z
updatedAt: 2026-12-16T11:45:44.238Z
acceptance:
  - text: "docs/ARCHITECTURE.md CT-BRIEF section (around line 50): add one sentence per astra design: a message between agents is delivered in full or the sender gets a refusal naming the field, actual size and limit — the taskboard never truncates constraints, scope, results, acceptance criteria, notes or history, and the orchestrator refuses an oversize brief (maxBriefChars default 20000) before creating a task; all refusal reasons are returned in one response; the orchestrator records proofRuns itself ("
    done: false
  - text: "respect the hard size ceiling of docs/ARCHITECTURE.md (24576 bytes; current ~24573 — keep within it; trim redundant wording nearby if needed without losing facts); run `node scripts/check-documentation.mjs` exit 0, `node scripts/check-file-size.mjs` exit 0, `node scripts/check-inline-docs.mjs` exit 0 if applicable; only docs/ARCHITECTURE.md edited; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT ≤10 lines with changed line and byte size"
    done: false
boardId: task-mxq1bme0-sxg848
chore: true
choreReason: "Astra design approved by the owner: the CT-BRIEF contract in docs/ARCHITECTURE.md must state the new rule — messages between agents are delivered in full or refused, never truncated. docs/ARCHITECTURE.md is a registered document and only the DOCS seat writes it."
nonScope: ["no edits outside docs/ARCHITECTURE.md", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-DOCTRUTH]
role: DOCS
scope: [docs/ARCHITECTURE.md]
---

Update docs/ARCHITECTURE.md CT-BRIEF per the astra design: messages between agents are delivered in full or refused (never truncated), all refusal reasons in one response, orchestrator records proofRuns itself while the architect gives decisions/verdict. Keep file ≤24576 bytes; checks green; short report.
