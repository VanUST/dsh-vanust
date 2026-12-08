---
name: "godot-draft-grid-constant-audit"
description: "A Godot draft/page grows at 1920 but its names, body text, key caps or paddings stay at 1152 size: audit constants that bypass LayoutGrid and prove the real page at both sizes."
whenToUse: "Use after scaling LayoutGrid facts when a draft card still has small text or tiny key caps on the 1920 capture."
metadata:
  evolvedFrom: "session-1cb0708d-68ca-49dc-82e1-f50e35857345; task-mwajwn3m-7z8bfh; commit 9243cc4"
  evolvedAt: "2026-11-10T11:00:35.561Z"
---

# Godot draft grid: constants are the hidden second path

The trap: `LayoutGrid.grown_facts` scales dictionary entries, but a view's `const NAME_SIZE`, `BODY_SIZE`, `KEY_SIZE`, padding and gaps bypass it. The page grows while its reading stays small.

1. Read the real view and grep every font/geometry constant. In this project inspect `app/ui/draft_table_view.gd` and `app/ui/ui_writ.gd` together.
2. Read `grid = facts["ui_layout_scale"]` after `_page_facts(model)` and multiply authored name/body/key point sizes by it. Round font sizes to whole points. Do not use a Control scale or upscale the paper TextureRect.
3. Scale write padding, block/line gaps and `MIN_MARK_SIDE` passed to `WritScript.fit_row`; use the same scaled padding in `_layout_page`, or fitting and drawing disagree.
4. Scale `WritScript.key_rect` and its `KEY_INSET`/`KEY_SIDE`. Pass the same grid at both the label placement and `key_caps` draw site; otherwise the numeral and its box separate.
5. Keep long effect/CURRENT reading in the page's neutral ink; leave hue on the name, mark and frame.
6. Run the real page capture at both sizes:
   ```sh
   node tools/run-probe.mjs res://tools/ui_draft_sheet.tscn -- --size=1152x648 --tag=pages1152
   node tools/run-probe.mjs res://tools/ui_draft_sheet.tscn -- --size=1920x1080 --tag=pages1920
   ```
   Inspect the longest doctrine, stat, weapon branch/evolution and refused states. Text must stay inside the card; `fit_row` may shrink the mark to make room.
7. Run `node tools/check-docs.mjs && node tools/check-dead.mjs --strict`, then `PROBE_WORKERS=4 PROBE_LOCK_WAIT=240 node tools/tasks.mjs math-full`. Quote `math.summary` and the exit code.

Evidence: Unnamed commit `9243cc4`, UX/UI review remediation, full gate 75/75 and real 1152/1920 page captures.
