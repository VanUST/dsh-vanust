---
id: TASK-350
kind: task
title: "Proof (R-COMPACT): compaction limit per provider+model; all Codex at 0.8 across 11 presets"
status: cancelled
revision: 6
createdAt: 2026-12-15T15:30:47.490Z
updatedAt: 2026-12-15T15:55:50.867Z
acceptance:
  - text: "parse profile/cordis.patch.yml (use the kit's own YAML parser or the installed harness package parser — do not add a dependency) and list every preset's compaction-basic config: every one of the 11 presets has thresholdRatio 0.8, retainRatio 0.08, no headroomTokens override, and modelPolicies: deepseek-flash 0.5, kimi k3.1-pro/kimi-for-coding/k3 0.5, openai-codex gpt-6.3-astra/gpt-6.2-astra/gpt-6.2-sol 0.8; only preset-architect keeps summarizationProvider/Model deepseek-flash (that is a summari"
    done: false
  - text: "compute the effective thresholds with the harness formula (dsh-compaction-basic/lib/index.js:124-133: threshold = floor(min(window*ratio, window - reservedOutput - headroom)); retain = floor((window - reservedOutput)*retainRatio); defaults headroom 65536): for Codex 272000/128000 → threshold 78464 and retain 11520 on EVERY preset (including architect); for deepseek-flash 1048576/256000 → 524288 and 63406; quote a small table; use the model window/reserve values from dsh-llm-deepseek and the prof"
    done: false
  - text: "`node scripts/kit-update.mjs --check --json` exit 0 and shows the profile drift (cordis.patch.yml) expected before apply; quote `node scripts/check-documentation.mjs` and `node scripts/check-portability.mjs` exit codes (should stay green); read-only: no edits; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; SHORT report ≤15 lines"
    done: false
boardId: task-mxouyzgo-9k652e
chore: true
choreReason: "Prove the owner-requested compaction config change: the limit is now per provider+model across all presets and all Codex models compact at 0.8 (R-COMPACT); the edit is already in profile/cordis.patch.yml and needs a measured check."
nonScope: ["no file edits", "no restart/stop of :3080/:3081/:3082, no kit-update --apply, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-COMPACT]
role: TESTER
scope: ["measurement: compaction limits after the profile edit (read-only)"]
---

Verify the compaction limit change (R-COMPACT) in profile/cordis.patch.yml by running a script that parses the profile and computes effective thresholds with the harness formula: all 11 presets share the same default/modelPolicies (flash/kimi 0.5; all three Codex models 0.8), no headroom override, Codex threshold 78 464 on every preset including architect, flash 524 288. Read-only; quote commands/exit codes. Short report.
