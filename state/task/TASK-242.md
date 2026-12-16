---
id: TASK-242
kind: task
title: "One REVIEWER pass at the end of the wave: what should not exist, contracts preserved"
status: cancelled
revision: 6
createdAt: 2026-12-14T15:00:05.864Z
updatedAt: 2026-12-15T14:23:40.498Z
acceptance:
  - text: "ONE review pass over the wave diff against base `0d7efad` with the economy charter ('what here should not exist?'): duplicated rules/helpers left beside a new owner, wrappers that only forward, dead code or stale comments from the extraction, special cases that should be a data row, anything added that the need does not justify"
    done: false
  - text: "contract verdict: public exports of the entry files preserved, tool schemas and refusal texts unchanged where the wave did not change them on purpose, the write order and single lock survive, the file-size ceiling and the ratchet hold; cite file:line for every finding"
    done: false
  - text: "findings ranked by severity with the smallest fix named; a clean verdict is stated as checked, not as silence; do not edit files; report SHORT: ≤25 lines"
    done: false
boardId: task-mxnefo65-a7ak8j
chore: true
choreReason: "The plan's one REVIEWER pass at the end of the implementation wave (PLAN ADDITION 8 tier table: when the gate flags, one smart pass asks 'what here should not exist?'); review work implements no requirement and changes nothing."
nonScope: ["no edits, no fixes, no re-measurement of the gates (TESTER did that)", "no restart, no commit"]
owner:
  kind: agent
  label: REVIEWER
preset: reviewer
role: REVIEWER
scope: ["the implementation wave review: read-only, economy charter and contracts"]
---

The plan's one REVIEWER pass at the end of the implementation wave: judge the wave diff against base `0d7efad` on the economy charter (what here should not exist? duplicated rules or helpers beside a new owner, wrappers that only forward, dead code, stale comments from the extraction, special cases that could be a data row) and on the contract (public exports preserved, tool schemas and refusal texts unchanged except where the wave changed them on purpose, the write order and the single lock survive, the file-size ceiling and ratchet hold). Findings ranked by severity with file:line and the smallest fix; clean areas named as checked. Read-only. Short report.
