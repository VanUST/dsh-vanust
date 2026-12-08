---
name: "godot-hud-two-resolution-capture"
description: "Give a Godot HUD the 1152x648 -> 1920x1080 uniform grid and capture it at both sizes, including short stamps at low fps, in this DSH environment."
metadata:
  evolvedFrom: "task-mw9dytpg-sgjfyj, commit 6c95307, 2026-11-10"
  evolvedAt: "2026-11-09T23:49:54.097Z"
---

# Godot HUD at 1152×648 and 1920×1080, with a real capture

The failures this prevents: a 1920 HUD that is a stretched 1152 bake, a pause still clamped at fit ≤ 1.0, a capture that proves nothing because it has no hostile rounds, and a stamp capture that misses because the engine is at 2 fps.

## 1. One grid module, lengths AND type

Create `app/ui/layout_grid.gd` (RefCounted):
- `REFERENCE = (1152, 648)`, `TARGET_SCALE = 1.6666667`.
- `scale_for(view) = clamp(min(view.x/1152, view.y/648), 0.5, TARGET_SCALE)` — one factor, never separate axes.
- `grown_facts(facts, scale)` multiplies the fact names that are lengths or type sizes (`ui_name_size`, `ui_body_size`, `ui_small_size`, plate widths/heights, rims, rule weights, tracking). Do NOT multiply alphas, coverage fractions, counts, durations or degrees.
- `TIMELINE=(310,88) XP=(400,52) GRACE=(146,44) BOSS=(420,34) MARGIN=24`.

The HUD reads the viewport at bind and on `viewport.size_changed`, computes the grid, scales the facts, and places plates from `MARGIN * grid`. Text then renders at the target point size; it is not a TextureRect stretch.

## 2. Pause: rebuild, do not resample

- `MAX_GROW = LayoutGrid.TARGET_SCALE`.
- `MAX_FIT = LayoutGrid.MAX_SCALE` (retire the old `1.0` clamp).
- `fit_now` uses `margin * grow`.
- At 1920: content 1104×600 × 1.6667 = 1840×1000; margin 24×1.6667 = 40; fit = exactly 1.0 and paper sub-viewport is 1840×1000. Text is 30 pt, not an 18 pt bake scaled.

Prove with `PauseResizeSheet` and read `grow`, `fit`, `plate_design`, `paper_viewport`.

## 3. World stamps must be WORLD items

A stamp that lives on a CanvasLayer above the world will cover hostile rounds. Add a `Node2D` under the arena with `z_index = 0`: body is `-1`, stamp `0`, hostile shot `1`.
- `_process`: `camera = get_viewport().get_camera_2d()`, `position = camera.get_screen_center_position() + offset/zoom`, `scale = 1/zoom`.
- Draw with `draw_string_outline` then `draw_string` so a warning red is readable over a red horde and no filled panel hides a round.
- A `readout()` returning `{active, kind, printed, z, elapsed}` is what the probe asserts.

## 4. Capture: Xvfb and Godot in the SAME bash call

DSH gives each bash call a private `/tmp`, so an Xvfb started in one call is invisible to a client in another (`/tmp/.X11-unix` missing). Start it and run the capture in one command:

```sh
Xvfb :99 -screen 0 1920x1080x24 -ac > .scratch/xvfb.log 2>&1 & XPID=$!
sleep 2
DISPLAY=:99 timeout 560 godot --path . res://tools/HudCaptureSheet.tscn -- final
kill $XPID
```

The sheet (Node2D, hand-run, listed in `TOOL_ENTRY`):
- for each size, `get_window().size = size`, wait `frame_post_draw` × 12 and a 0.45 s timer;
- stock the field to its ceiling and spawn hostile rounds directly into `combat.bullets` (`pool.spawn(at, 0, seed, 0, 0); pool.velocities[i] = inward * speed`) — do not rely on AI fire for the "hostile rounds present" claim;
- capture `get_viewport().get_texture().get_image()` after `frame_post_draw`, save under `reports/hud/`, print one JSON row with window/viewport/grid/plate sizes/alive/hostile_rounds/stamp/layer;
- add a lane filter `-- <tag> <mode> <width>` so a slow 1920 boss lane can be re-run alone.

## 5. Short stamps at low fps

At heavy horde density the engine drops to ~2 fps. Any 1 s stamp expires in one frame. Capture the CLEARED/INBOUND frame on the FIRST `frame_post_draw` after the transition, not after a settle:
- after `debug_clear()` or `debug_jump()`, wait one frame, read state and grab the image immediately;
- if a reward page would cover the stamp, gate the page opener on `hud.reward_ready()` (stamp elapsed ≥ 0.85 s) rather than on a new gameplay timer;
- a stamp that must be proven "prints once" is better asserted through a case module calling the watcher twice than through a screenshot.

## 6. Probe without crossing the 500-line ceiling

- Put the HUD probe in `tools/probe_hud_visual.gd` and register one line in `tools/probe-list.mjs` (every `.gd` entry is in both gates).
- When the probe reaches 500 lines, move a whole rule into a `tools/hud_*_case.gd` module with `static run() -> Dictionary`, preload it, and turn `ok=false` into one `_fail`.
- Run `node tools/check-docs.mjs` and `node tools/check-dead.mjs --strict` before the gate: unused `const`s in a new palette/layer module are DEAD_DECL until a probe reads them, and one extra line over 500 is UNEXCUSED unless the file is in `LINE_CEILING_DEBT`.
- Fast gate: `PROBE_WORKERS=4 PROBE_LOCK_WAIT=240 node tools/tasks.mjs math`; quote the `math.summary` line. Do not run math-full concurrently with another agent.
