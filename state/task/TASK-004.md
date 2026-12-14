---
id: TASK-004
kind: task
title: "W1-T2 field mask for agent-origin writes"
status: done
revision: 8
createdAt: 2026-12-10T14:48:34.871Z
updatedAt: 2026-12-10T16:50:07.774Z
boardId: task-mxho9mf8-yjqi98
nonScope: ["No other plugin; no scripts/, no docs/", "Do not change the owner-basis code beyond what the mask requires", "Do not gate `read`, `debt` or the auto-archive cleanup called from read/list: the mask is a write rule"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: REQ-002
reqIds: [REQ-002]
resultEvidence: ["node tests/w1/write-mask.mjs -> ok AC-4 text refused, AC-4 title refused, AC-4 status accepted, AC-5 human text accepted, failedProbes 0, probes 5, exit 0 (case agent-patch-of-an-owner-field-is-refused-by-name-a-human-pat, run mxhqthtl-jg8ql-1, surface plugins/analysis 49fed942…)"]
resultSummary: "Маска полей: агентская запись меняет только ход работы (статус требования, трассу, proofRuns, доказательства, человеческий слой), остальное — owner_only_field с именем поля; confirm/archive — только владелец. Принят измеренный прогон кейса agent-patch-of-an-owner-field-is-refused-by-name-a-human-pat / mxhqthtl-jg8ql-1."
role: BACKEND
scope: [plugins/analysis/store.mjs, plugins/analysis/analysis.mjs]
steps: ["Enumerate the owner-authored fields of the record", "Refuse an agent-origin patch that touches any of them, naming the field", "Keep status, trace, proofRuns and evidence writable by an agent", "Gate the intake actions by origin", "Run the plugin tests and quote exit codes"]
stepsDone: 0
---

W1-T2 (R-WRITE): an agent changes execution state but never authors truth. Mask agent-origin record patches to requirements[].status, trace, proofRuns, evidence and the mechanical human layer; every other field (requirement text, criteria, source, title, requestedSolution, businessOutcome, process, architecture, data, contracts, invariants, decisions, openQuestions, sizing, plan items) is owner-only and its refusal names the field and the owner path. The same origin rule gates the intake actions: draft is agent-allowed, confirm and archive are human-only.
