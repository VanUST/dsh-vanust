---
name: "validate-synthetic-video-gt-offline"
description: "Prove synthetic video fixtures and their per-frame GT offline by decoding clips and scoring IoU/coverage, then score the live product watermark/track artifacts against the same GT."
whenToUse: "Building or extending deterministic synthetic media fixtures with GT for a labeling/segmentation pipeline, and scoring the product output after injection."
metadata:
  evolvedFrom: "task-mw9b0sbm-59572e (live 14080 product scoring + cleanup)"
  evolvedAt: "2026-11-09T14:34:33.405Z"
---

# Validate synthetic video GT offline (no queue, no DB, no container)

Use when a synthetic media fixture must prove its own ground truth before it is injected into a live labeling queue (or when the queue is busy with an audit and injection is forbidden).

## Why
Injecting first and reading product artifacts back couples fixture correctness to the product run. Decode the generated clip itself and score it against the declared GT: fixture bugs and GT bugs surface in ~1 s with zero side effects. The same GT then scores the product output later.

## Procedure
1. Generate per-frame exact fixtures with ffmpeg drawbox. Draw each frame's rectangle explicitly and merge consecutive identical frames into one `between(n,a,b)` filter; a moving object costs one filter per frame, a static one a single filter:
   ```
   drawbox=x=X:y=Y:w=W:h=H:color=0xRRGGBB@1:t=fill:enable='between(n,FIRST,LAST)'
   ```
2. Put the GT in the same JSON the product validator will read: per-frame `frames[].bbox` (or `watermarks[]` with instance+rect) and an explicit `present: false` + `bbox: null` for gaps. Add a per-second `sampled[]` view when a product artifact samples at 1 fps.
3. Pin determinism: store `sha256` per clip in the GT and a manifest with the GT hash. Regenerate twice, `diff` the `sha256sum` output; exit 0 means deterministic. Identical clips legitimately share a hash.
4. Validate locally: `ffmpeg -v error -i clip.mp4 -f rawvideo -pix_fmt rgb24 -` (bytes, NOT `text=True`), reshape to `(frames, H, W, 3)`, classify pixels by palette (max channel distance <= 40), rasterize the GT rect, compute mask/box IoU and coverage. Print named PASS/FAIL, write JSON, exit non-zero on any FAIL.
5. Thresholds that work for pure-colour H.264 fixtures: IoU floor 0.90, coverage floor 0.99, false-positive ratio ceiling 0.02, zero pixels on absent frames, decoded frame count == GT frame count.
6. Run a negative control in-process: deep-copy one GT spec, shift every rect, re-score without touching files. It must FAIL (coverage 0.0). A validator that cannot fail is not evidence.

## After injection: score the live product artifacts
1. Watermark: prompt through the real UI gesture (WATERMARK mode, B, drag the GT rect). The client writes the anchor via `/v1/watermark/edit` op=replace, then the whole clip via op=replace_frames. Read `watermark_masks.parquet` from the pending tier first, then `cache/artifacts/<scene>/`, decode with the product `mask_format.read_frame` at the sampled clip frames (0,10,20,30 for 1 fps over 4 s), and score union IoU, per-GT-instance label recall, label precision.
2. Track: create a box with a real drag; if the viewer says "кадр не измерен" (assets race), create it through the product form route `POST /review/<scene>/boxes` op=replace_boxes with the exact GT box, then select it and press T. Read `/v1/scenes/<scene>/boxes` and score present-frame coverage, box IoU, boxes on GT-absent frames, duplicate boxes per frame.
3. TRAP: the whole-clip watermark run sends `toClip = clip_frame_count - 1`. If `round((clip_frame_count-1)/clip_fps*sampling_fps) >= sampled_frame_count` the bridge refuses with "clip frame 39 maps to sampled frame 4, outside the directory's [0, 4)" and only the anchor is saved. Check `/context` `clip_fps` against the sampled `frame_count` before expecting a plane: a 40-frame clip probed at 9.52381 fps (4.2 s) triggers it; 10.0 fps does not.
4. Cleanup must remove `cache/artifacts/<scene>`, `cache/ui/frames|atlas/<scene>` and the pending dirs through the db-ui container (they are root-owned), not only the DB rows. Verify `pending_review` returned to the count you measured BEFORE injection, and record that baseline: it may not be the number in the brief.

## Failures this prevents
- Reading `text=True` for rawvideo: corrupts bytes and the decode fails.
- Validating only after injection: queue audit interference, stale artifacts, and no signal on whether the CLIP matches its GT.
- Per-second GT for a moving object: a 10 fps mover moves 5 px/frame; second-granularity GT scores 0.78 box IoU and calls a correct fixture wrong.
- Pure-colour equality tests: H.264 4:2:0 edges shift; use a tolerance and an fp ceiling instead.
- Blaming the fixture for a product frame-space refusal: the whole-clip watermark failure is a product range bug, reproducible with a named error.

## Evidence
Task task-mw9ag15o-8jfa0q: 13 deterministic clips, 5/5 PASS at IoU 1.0/0.998, shifted-GT negative control FAIL, two generate runs diff-clean.
Task task-mw9b0sbm-59572e: live 14080 — wm_static PASS (IoU 0.9938), wm_two FAIL with the frame-map refusal, trk_static/trk_moving PASS (coverage 0.975), trk_occluded FAIL (0.6667, no re-acquire), queue restored to the measured baseline.
