---
name: "measure-overlap-to-localisation-curve-on-video-maps"
description: Build a leakage-free coverage split, measure per-frame geometric overlap, bin success with Wilson CIs, and validate map cross-frame consistency before claiming where the baseline localises.
metadata:
  evolvedFrom: "task-mwc8cwsz-t7w2ys STAGE6-PILOT (2026-11-11): reports/wp6/stage6_pilot/REPORT.md, tools/baseline/run_stage6_pilot.py"
  evolvedAt: "2026-11-11T14:54:20.741Z"
---

# Measure overlap → localisation-success curve on video / per-frame maps

Use when a brief asks for "success as a function of train-test overlap" (e.g. 35 % vs 75 %) on
sequential video data or per-frame reconstructed maps, and you must keep test out of the support.

## 1. Split and support (before any metric)

1. Take the held-out frames from the cache's own split (`splits=='test'`, else `roles=='query'`);
   pool = `train` / `reference`. Never let a test frame into the support.
2. Sample query depth pixels (≈1200 per frame), back-project with that frame's K/R/t to 3-D points:
   `Xw = cam @ R.T + center`, where `cam` is the unprojected metric point and `center = -R.T @ t`.
3. Coverage of a support candidate = fraction of those points that project **in-frame, positive
   depth, and within ~30° of the candidate's optical axis** (`forward = R[2, :]`). Without the cone
   test the coverage saturates immediately on nadir/aerial video and the split adds nothing.
4. Select greedily by marginal coverage under a hard budget; assert `support ∩ test == ∅` in code
   (not in prose) before building any gallery.

## 2. Per-frame overlap (the quantity the answer is about)

For **every** held-out frame (not a 20-frame sample — the brief will ask for per-frame values):
`overlap_geom` = fraction of its 3-D points inside ≥1 support frame (no cone), and `overlap_view` =
same with the 30° cone. Persist one row per frame (source, query id, both overlaps, retrieval rank,
hit, pnp_ok) to `per_query.json`.

## 3. Success definition at fixed budget

- Gallery A = real support frames; gallery B = A + renders cut from existing side-by-side videos
  (right half) whose source frames are **training** frames only.
- Fixed Top-K (e.g. 4), fixed matcher/feature budget. Positives for a continuous sequence = the k
  (3) real support frames nearest in frame index; renders are distractors, never positives. Report
  recall, median rank, and how many of the top-K are real — that last number shows *why* B loses.
- Bin by overlap in 10 % steps and give n and a Wilson 95 % CI (`p̂ ± z…`) per bin; also give the
  threshold curve `P(success | overlap ≥ t)` for t = 10…90 and **per source**, because a pooled
  curve confounds sources with different failure modes.

## 4. Validate the map before any pose claim

On the one source that has GT pose, compute the relative rotation between cache cameras and GT
cameras at temporal gaps 1 / 10 / 40 frames. If the error grows (e.g. 3° / 34° / 90°), the caches
are locally consistent only: cross-frame 2D-3D / PnP across distant frames is not a pose
measurement, and no pose-success claim can be made. Per-frame consistency does not rescue it —
source-pose renders cancel R, so coverage 1.0 does not validate the camera.

## 5. Trap that decides the answer

On dense 30 fps video, geometric overlap saturates (here: no frame below 20 %, 10/220 below 50 %, so
success was flat 0.626 at ≥35 % vs 0.613 at ≥75 %). Do not report "flat" as a finding about the
baseline without saying it is a property of the split; state that a 35-vs-75 boundary needs held-out
frames chosen to be far from the support (spatial block per scene or a temporal stride comparable to
the sequence length). Otherwise the curve cannot answer the question it was built for.
