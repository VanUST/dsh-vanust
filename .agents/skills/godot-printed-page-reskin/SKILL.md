---
name: "godot-printed-page-reskin"
description: "Reskin a Godot draft/weapon/shop/result page to the printed contract at 1152 and 1920, and capture every page state with the real run."
metadata:
  evolvedFrom: "task-mw9uemg9-sxofea, commits f4c28fc and e85b1f5, 2026-11-10"
  evolvedAt: "2026-11-10T01:01:29.439Z"
---

# Printed page re-skin in this Godot project

The failures this prevents: a page that grows only by stretching a baked plate, phantom paper panels on a 1- or 2-card page, a rank-3 sheet that still draws the reroll panel, a shop grid whose descriptions spill into the next card, and a capture tool that photographs a blank pause because the run is AWAITING_LEVEL_UP_CHOICE.

## 1. One grid for every page

`app/ui/layout_grid.gd` already owns `REFERENCE=(1152,648)`, `TARGET_SCALE=1.6666667` and `grown_facts(facts, scale)`. Add the page facts to `SCALED_LENGTHS`: `ui_page_width`, `ui_page_height`, `ui_page_margin`, `ui_card_width`, `ui_level_height`, `ui_upgrade_height`, `ui_reroll_height`, `ui_panel_gap`, `ui_panel_pad`, `ui_panel_chamfer`, `ui_level_bar`, `ui_mark_side`.
Then `draft_ui.bind` sets `_grid = LayoutGrid.scale_for(viewport)` and passes `_scaled(_read_facts())`; resize re-runs the same path. The view rebuilds at 760×430 (1152) or 1266×716 (1920), with type multiplied, not a Control scale.

## 2. Geometry the probe demands

`tools/probe_level_page_geometry.gd` requires the three-card row to fill the page's inner width exactly and every panel to stay inside the inner height. For 760×430 choose:
- `ui_page_margin=24`, `ui_panel_gap=14`, `ui_card_width=228`, `ui_upgrade_height=258` → `3*228+2*14=712=760-48`; vertical `24+52+14+258+14+44=406=430-24`.
Changing only the width leaves the last card short of the inner right; changing only the height pushes the reroll out. Run the probe after any page-size edit.

## 3. Variable card count

`draft_panels.panels(facts)` defaults to THREE upgrade rects, and `draft_panels.paper()` uses that default. A two-card branch page or one-card evolution page therefore drew paper for phantom cards and a grey block behind the row.
- Build the paper presentation from the actual card rects in `draft_table_view._draw_paper`:
  `for rect in _column_rects(): paper_present.append({"rect": rect, "alpha": 1.0, "picked": false})`
- Set `ui_reroll_height=0` for `weapon_branch` and `weapon_evolution`; the product hides the reroll words but the panel itself is drawn by the content pass.
- Centre a single card in `draft_panels.upgrade_rect` when `count <= 1`.

## 4. Page-specific facts

`draft_table_view._page_facts(model)` duplicates `_base_facts` (which already carry `ui_layout_scale`) and multiplies overrides by that scale:
- `weapon_branch`: 700×410, margin 30, card 310, gap 20, height 260, reroll 0.
- `weapon_evolution`: 700×410, margin 30, card 420, gap 20, height 240, reroll 0, mark 120.
The presenter `_fact` overrides the evolution deal/pick/exit to 0.55/0.95/0.25 = **1.75 s**; the sheet tool must read the presenter's facts, not `UiStyle` defaults, when recording the length.

## 5. The page kinds the presenter drops

`view_model` is a hand-built dictionary. Add `current` for doctrine cards (rule in `effects`, computed line in `current`; the view prints a `CURRENT` label before it), and add `weapon_rank`, `weapon_branch`, `weapon_kind`, `weapon_id` for weapon cards. Without those keys the layered icon and the BASE/CHANGED loop silently never appear.

## 6. Shop page

- `PAGE=940×500`, 2×4 grid, `GRID_LEFT=28`, `GRID_TOP=96`, `GRID_BOTTOM=76`, `GRID_GAP=14`; card cell = `(940-56-3*14)/4 × (500-96-76-14)/2`.
- `shop_card.gd` draws the rarity frame as shape: common single grey, uncommon cyan with two corners, rare double grey-gold plus seal, legendary torn double plus four unequal notches. `clip_contents=true` or long artifact text spills into the next card.
- The price is drawn at `size.y - 10` right-aligned; `ACQUIRED` / `INSUFFICIENT` at the same baseline on the left.
- The acquired notice is `290×82`, placed at `(frame.x - 290*grid - 24, (24+44+8)*grid)` so it sits under the 146×44 grace plate rather than over it.
- Scale the whole page with `_panel.scale = grid`; its own dark `ColorRect` ground is needed or the HUD and the previous evolution page show through.

## 7. Captures

`tools/ui_draft_sheet.gd` now accepts `-- --size=1920x1080 --tag=pages1920`, hosts the run in a SubViewport of that size and writes under `reports/ui/<tag>`. To photograph pages the real gate would not naturally reach:
- set `_run.draft._gate_kind = "milestone"/"weapon_branch"/"weapon_evolution"` before `presenter._open_page(ids)`;
- open doctrine cards with real law ids, branch cards from `progression.branch_card_ids()`, evolution from `progression.evolution_card_id()`;
- after a direct page, set `presenter._open=false`, `_phase="resting"`, `_pick_index=-1`, and `view.show_model({"open":false,"cards":[]})` so the next page does not draw underneath;
- `_close_page`-style helpers that pick cards can mutate the machine; prefer direct open for a sheet.
- For the pause sheet, clear a pending `AWAITING_LEVEL_UP_CHOICE` (`pending_choices=0; _set_state(ACTIVE,"sheet")`) before pausing, or the ledger photographs nothing.

Run the pause sheet with Xvfb and Godot in the same bash call (DSH gives each call a private `/tmp`). Gate: `PROBE_WORKERS=4 PROBE_LOCK_WAIT=240 node tools/tasks.mjs math`; `node tools/check-docs.mjs`; `node tools/check-dead.mjs --strict`. New long tools need a `LINE_CEILING_DEBT` entry with a reason.
