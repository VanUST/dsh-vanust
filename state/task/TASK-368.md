---
id: TASK-368
kind: task
title: "Boundary fix: scripts/context-bounds-proof.mjs stale after R-COMPACT (Codex 0.8, all presets identical)"
status: cancelled
revision: 7
createdAt: 2026-12-16T08:32:35.421Z
updatedAt: 2026-12-16T10:49:58.969Z
acceptance:
  - text: "scripts/context-bounds-proof.mjs assertions match the current compaction profile (R-COMPACT): every one of the 11 presets has thresholdRatio 0.8 default, retainRatio 0.08, no headroomTokens, modelPolicies deepseek-flash 0.5, kimi k3/k3.1-pro/kimi-for-coding 0.5, openai-codex gpt-6.3-astra/gpt-6.2-astra/gpt-6.2-sol 0.8; architect preset has no 0.5 exception and no 32K headroom; computed thresholds Codex 272000/128000 → 78464 (retain 11520), deepseek-flash 1048576/256000 → 524288 (retain 63406)"
    done: false
  - text: "the proof derives the values from the current profile/harness data (keep its existing derivation style; do not hard-code text of source) and passes: `node scripts/context-bounds-proof.mjs` exit 0 with check count quoted"
    done: false
  - text: "`node scripts/check-file-size.mjs` exit 0 (keep within baseline; report), `node scripts/check-portability.mjs` quote; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; SHORT report ≤15 lines"
    done: false
boardId: task-mxpvguma-1s1pw6
nonScope: ["no profile edits", "no edits outside scripts/context-bounds-proof.mjs", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-COMPACT]
role: BACKEND
scope: ["update compaction proof scripts/context-bounds-proof.mjs for R-COMPACT (prose paths)"]
---

Fix the stale compaction expectations in scripts/context-bounds-proof.mjs after the R-COMPACT profile change: all 11 presets identical (0.8 default, flash/kimi 0.5, all Codex models 0.8, no headroom override), computed Codex threshold 78464 and flash 524288; the proof must pass exit 0. Quote commands and exit codes. Short report.
