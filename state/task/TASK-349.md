---
id: TASK-349
kind: task
title: "Old leftover G1–G3: chain header rollout to plugin modules + check-chain gate"
status: cancelled
revision: 5
createdAt: 2026-12-15T15:25:19.553Z
updatedAt: 2026-12-15T15:36:06.221Z
acceptance:
  - text: "every source module under plugins/ that carries the four-field module block also carries the chain header (ACCEPTS: REQ ids / PROOF: script path) with real values — requirement ids only where the module truly serves them, proof script named where one exists; modules with no requirement say so explicitly per the chain convention (read chain.mjs/check-chain.mjs for the exact grammar)"
    done: false
  - text: "the gate `scripts/check-chain.mjs` validates all modules with the header (ratchet baseline like check-inline-docs only if justified) and is wired into `make verify`; `node scripts/check-chain.mjs` exit 0 with before/after header counts quoted; existing chain tests pass"
    done: false
  - text: "`node scripts/check-portability.mjs` 25/25 exit 0 (repack every plugin whose source changed — comment-only edits still need repack; quote pack commands/new versions), `node scripts/check-file-size.mjs` exit 0, `node scripts/check-inline-docs.mjs` exit 0; do not edit tests/ (a sibling task holds it) or scripts/session/; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT ≤25 lines"
    done: false
boardId: task-mxourxwp-f5r5b2
nonScope: ["no behavior changes beyond headers and the chain check", "no edits in tests/, scripts/session/, scripts/lib/session/, or the paused P3 paths", "no docs edits, no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: b37e90f1-fa89-4743-b7d7-3f65f3183b9f
preset: backend
reqIds: [R-CHAIN]
role: BACKEND
scope: ["header comments in plugin source modules; scripts/check-chain.mjs and scripts/chain-proof.mjs (no other paths)"]
sessions:
  - sessionId: b37e90f1-fa89-4743-b7d7-3f65f3183b9f
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T15:25:11.527Z
---

Do the old programme's G1–G3 leftover: roll the chain header (ACCEPTS/PROOF) out from the single proof-guard module to the plugin source modules that carry the module block, with real requirement ids / proof script names; make scripts/check-chain.mjs cover every module (ratchet only if justified) and wire it into make verify; repack every plugin whose source changed and keep portability/file-size/inline-docs green. Run the checks and quote commands/exit codes. Short report.
