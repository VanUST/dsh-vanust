---
id: TASK-171
kind: task
title: "Boundary gate after the extraction wave: make verify and the 500-line inventory"
status: done
revision: 6
createdAt: 2026-12-14T11:05:39.705Z
updatedAt: 2026-12-14T11:11:26.031Z
acceptance:
  - text: "every `make verify` gate's exit code is quoted, with the first failing line of each red gate (a red gate must not hide the gates after it: run the remaining gates separately)"
    done: false
  - text: "the list of every tracked source file over 500 lines is quoted with its line count, split into product sources, shipped scripts and tests/proofs"
    done: false
  - text: "the package versions installed and in the tree are named so the measurement says which build it read"
    done: false
  - text: "no file is edited"
    done: false
boardId: task-mxn625wg-d46868
nonScope: ["no edits, no fixes — report only"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-NAV2]
role: TESTER
scope: ["the boundary gate after the extraction wave: read-only measurement"]
---

Run the boundary gate of the extraction wave (W-5 measurement) and report the true state: `make verify` to completion (background job; quote every gate's exit code and the first failing line of each red — if make stops at the first red, run the remaining gates separately), then list every tracked source file still over 500 lines with its count, split into product sources, shipped scripts and tests/proofs, and name the installed and in-tree package versions. Read-only; fix nothing.
