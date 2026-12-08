---
name: "invert-batch-local-camera-projection"
description: "Unprojecting cached depth into a map and re-rendering it: get the inverse of X_c = R·X_w + t right (X_w = cam·R + centre, not cam·Rᵀ), and prove it with a self-render of a frame whose R is far from identity."
metadata:
  evolvedFrom: "task-mwdf3j0n-3t3uhs STAGE6-UTILITY-LAYERED (2026-11-12): self-render coverage 1.0 only after fixing tools/baseline/run_stage6_utility.py; correction addendum in reports/wp6/stage6_pilot/REPORT.md"
  evolvedAt: "2026-11-12T11:01:28.588Z"
---

# Invert a batch-local camera projection without a silent frame bias

Use when you unproject cached depth (VGGT/streaming/batch-local caches) into a map and then
re-render it, especially when the map mixes frames of one batch.

## The trap

The cache stores `R_cw` (world→camera) and `t_cw`, and a batch-local `centre = -R_cw^T t_cw`.
In row-vector form the projection is `X_c = X_w @ R.T + t`. Its inverse is

    X_w = cam @ R + centre          # NOT cam @ R.T + centre

`cam @ R.T + centre` is wrong for every frame whose R is not ≈I. Frame 0 of a batch has
`t≈0, R≈I`, so a self-render of frame 0 still looks perfect and the bug survives a casual check.

## Procedure

1. Write `unproject(depth, K, R, centre)` with `X_w = cam @ R + centre` and `centre = -R.T @ t`
   (or read `center_batch_local` from the manifest). Never pass `t` into the inverse.
2. Prove it with a **self-render of a frame whose R is far from I**: unproject that frame's depth,
   render with its own K/R/t. Expected: coverage 1.000 and depth residual < 2 %. If coverage
   collapses on later frames of the batch while frame 0 is perfect, the inverse is transposed.
3. Then check held-out frames: render the map into a validation/test camera at its own K/R/t;
   coverage should be ≥0.92 and depth residual a few percent for adjacent frames.
4. Keep the check in the tool output (`tier0_validity.self_render.coverage_median`) rather than in
   a one-off test, so a future transposed inverse fails the run instead of shifting the numbers.
5. If you already reported numbers computed with the wrong inverse, do not silently rewrite the
   report: append a correction addendum naming the expression, the fix, the rerun command/exit
   code and the superseded tables.

## What it prevents

Coverage that silently drops with temporal distance (0.69, 0.37, 0.07 …), depth residuals that
look plausible, "renders are useless / the map drifts" conclusions that are pure frame bias, and
PnP that fails for a reason unrelated to matching. In this workspace the symptom was a batch-local
map whose self-render coverage fell from 1.0 at frame 0 to 0.07 at frame 9 while the projection of
a frame's own points should always be 1.0.
