---
name: "godot-window-resize-proof"
description: "Prove or fix a Godot UI/window resize bug at real monitor sizes when the standard probe runner's 1280x720 Xvfb hides it."
whenToUse: "Use when a Godot UI bug only appears at a window larger than the design frame (rescaled or blurry pause/menu/HUD), or when evidence must include the same scene at several window sizes."
metadata:
  evolvedFrom: "task-mw4t2ays-wp1v4x (pause scaled 1.696x at 1920x1080, capped to 1.0)"
  evolvedAt: "2026-11-06T10:15:08.324Z"
---

# Godot window-resize proof

## The trap
`tools/run-probe.mjs` starts its own Xvfb at **1280x720** (`probe-runner.mjs`, the `-screen 0 1280x720x24` argument). A capture that sets a 1920x1080 window is clamped or judged at the wrong frame, and an upscale bug stays invisible because 1280x720 is close to a 1152x648 design frame.

## Steps
1. **Capture on a monitor-sized private display.** This machine keeps `:99` at 1920x1080. Add a windowed capture scene (Node2D root) that loads the real scene, then run it directly, not through `run-probe.mjs`:
   ```
   DISPLAY=:99 godot --path . res://tools/YourSheet.tscn -- before
   ```
2. **Set the window size inside the tool.** `get_window().size = Vector2i(w, h)`, then wait for `size_changed` plus `await get_tree().create_timer(0.45).timeout` and several `await RenderingServer.frame_post_draw` frames (a 0.3 s debounce/timer may also need to elapse).
3. **Read the real pixels.** `get_viewport().get_texture().get_image()` after `frame_post_draw`, save PNGs under `reports/<subject>/`. Capture both the running and the held/affected state at each size.
4. **Measure the resample ratio, not the vibe.** A Control inside a scaled parent reports its on-screen size through `get_global_rect()`. Compare its width with its design width: > 1 means source pixels are being stretched (blur); == 1 is native; < 1 is a downscale. Print window, viewport, stretch mode, the layout scale and the two widths in one JSON line.
5. **Confirm the game frame did not move**: `get_viewport().get_visible_rect().size` and `ProjectSettings.get_setting("display/window/stretch/mode", "disabled")` in both frames.
6. **Fix the smallest owner.** When the UI's lengths are screen pixels, clamp the layout scale to `[floor, 1]`; do not scale a fixed-resolution SubViewport/TextureRect up. If the design truly wants it larger, re-bake the render target at the fitted scale instead.
7. **Fix the panel dressing too.** A child-sized full-frame shader pass (de-resolve/scrim) inside the scaled container must be counter-sized: `size = view / fit`, `position = -layout.position / fit`, `scale = ONE`; otherwise it covers the content rect, not the frame.
8. **Keep the checks green.** A hand-run capture must be listed in `tools/check-dead-files.mjs` `TOOL_ENTRY` with its run command. If a probe grows past 500 lines, add a reason to `LINE_CEILING_DEBT` in `tools/check-docs.mjs`. Then run:
   ```
   node tools/check-docs.mjs && node tools/tasks.mjs selftest
   PROBE_WORKERS=1 node tools/tasks.mjs math
   ```
   Use `PROBE_WORKERS=1` when another engine run may hold the machine-wide lock: the default pool refuses probes after a 30 s lock wait (`lock_busy`), which looks like a red gate but is contention.
