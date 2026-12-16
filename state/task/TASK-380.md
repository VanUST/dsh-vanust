---
id: TASK-380
kind: task
title: "Owner confirmation basis on 44 requirement drafts (hand-applied on owner's 'Подтверждаю')"
status: cancelled
revision: 6
createdAt: 2026-12-16T09:01:01.195Z
updatedAt: 2026-12-16T10:17:49.628Z
acceptance:
  - text: "edit docs/analysis/harness-workflow.json with a node script: for every requirement whose status is not 'proven' and whose source.kind is not 'owner', set `draft: false` and source = { kind: 'owner', by: 'owner', quote: the owner's verbatim message, quoteHash: sha256 hex of that exact quote's UTF-8 bytes, capturedAt: current ISO time }; the owner's verbatim quote is: Подтверждаю. В конце ревью тем же архитектором что делал план (copy the exact characters; compute the hash over the same bytes you"
    done: false
  - text: "leave proven requirements (R-AUTH, R-WRITE) untouched except draft flag if present; do not change text, criteria, trace, decisions; after the edit quote JSON parse and print: requirements total, changed count, how many owner-basis now, quoteHash printed, draft true count (should be 0 for the changed set); note the record fingerprint now mismatches until the architect re-seals (task to follow)"
    done: false
  - text: "no other files edited; `node scripts/check-file-size.mjs` exit 0; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; SHORT report ≤15 lines"
    done: false
boardId: task-mxpwh9dk-nlff4v
chore: true
choreReason: "Owner confirmed the requirement drafts in chat ('Подтверждаю. В конце ревью тем же архитектором что делал план'); the panel confirm is unreachable for him, so the orchestrator records his verbatim approval as the owner basis on the 44 unproven requirements (same retroactive procedure the owner asked for decisions) and the architect re-seals the record."
nonScope: ["no other file edits", "no requirement text/criteria/trace/decision changes", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
role: BACKEND
scope: ["record owner confirmation edit (owner approved, hand-applied)"]
---

Record the owner's chat confirmation on the 44 unproven requirement drafts: set draft:false and source {kind:'owner', by:'owner', quote:<owner's verbatim approval>, quoteHash:sha256(quote), capturedAt:now} in docs/analysis/harness-workflow.json via a one-shot node script; leave proven rows, text, criteria, trace and decisions untouched; report counts and the hash. Short report.
