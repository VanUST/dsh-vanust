---
name: "canonical-scene-frame-and-per-pixel-validity"
description: Building a canonical scene frame (O/n/e1/e2) or replacing whole-frame validity with per-pixel masks: zenith sign, look-at roll, rotation order and the envelope gate.
whenToUse: "When a batch-local map needs a scene frame for orbit/probe cameras, when a render looks rotated by 180 degrees or rolled, or when a frame-mean validity threshold is rejecting frames that have usable pixels."
metadata:
  evolvedFrom: "Session 2026-11-12, task task-mwdimyvj-wyxoir (IMPL-FRAME-VALIDITY, GEOMETRY role): src/geometry/canonical_frame.py, src/rendering/observability.py, tests/test_render_guardrails.py (22 passed), reports/wp6/render_guardrails/REPORT_frame_validity.md"
  evolvedAt: "2026-11-12T13:46:04.078Z"
---

# Canonical scene frame and per-pixel render validity

Use when a batch-local point map needs a scene frame (origin, zenith, in-plane axes) for camera
generation, or when a whole-frame "supported fraction" decides whether a render may be used. Both
were load-bearing in this workspace and both had traps that cost retries.

## 1. Frame: O, n, e1, e2, s

- `O` = geometric median (Weiszfeld, 20 iters, tol 1e-6), coordinate-wise median as fallback.
  Assert permutation invariance: permuting the points must not move `O`, `n`, `e1` (1e-9).
- `n` = camera-up prior `normalize(sum(-R_i[1]))` refined by surface normals within 30 deg,
  accepted only if it stays within 15 deg of the prior. Then fix the sign towards the cameras:
  `if n·(median C - O) < 0: n = -n`. If the cameras sit in the surface plane (|proj| < 0.1·|C-O|)
  keep the prior sign and record `zenith_source = "camera_up_ambiguous"` (indoor corridors hit this).
- `e1` = largest eigenvector of the in-plane covariance, with an explicit sign fix against a reference
  axis; `e2 = n × e1`, then re-orthogonalise `e1 = e2 × n`. Assert `cross(e1,e2) == n` and
  `det([e1,e2,n]) == +1`.
- `s` = median `|p - O|`; report distances as `rho = |d|/s` and keep raw units.
- Spherical: `elevation = asin((d·n)/|d|)`, `azimuth = atan2(d·e2, d·e1)`; round-trip 10k random
  points at 1e-9 before using the sampler. Record `elevation_source`, `planarity`, `inverted`,
  `eigen_ratio`, `collinear`, `right_handed`, `frame_confidence` in the metadata.

## 2. Camera orientation: the 180-degree trap

Never build a sweep camera as `look_at(centre, target, up=surface_normal)`: for a camera looking at the
surface it was reconstructed from, `up ≈ -z`, `up × z` degenerates, the fallback is an arbitrary roll,
and the rendered image is rolled (a 180-degree case is one outcome).

- Sweep: `R_sweep = R_about(n, yaw) @ R0`, `t = -R_sweep @ C`. yaw 0 is exactly the anchor pose.
- Arbitrary camera: `look_at_explicit(centre, target, image_up)` with `y = -image_up`,
  `x = y × z`, and a `degenerate_up` flag when the projected up is shorter than 0.1.
- Camera-frame orientation (yaw/pitch/roll) must be **left**-multiplied onto the look-at matrix:
  `R = Ryaw @ Rpitch @ Rroll @ R_lookat`, with roll about `+z_cam`, pitch about `+x_cam`, yaw about
  `+y_cam`. Right-multiplying rotates the world axes and moves the optical axis (the "fix" that breaks
  the forward vector).
- Prove it, do not assume: render the source pose through `R0` and through the reconstructed
  construction; require SSIM >= 0.95 and |roll| < 1 deg. On real batches this gives SSIM 0.99998 and
  roll ~1e-15 deg. A `look_at` whose target is the scene origin is a *different view*, not a proof:
  put the target on the anchor's own optical axis (`C0 + R0[2] * median_depth`).

## 3. Per-pixel validity instead of a frame mean

- Classify every pixel: `valid` (hit, support >= 2, view deviation <= 25 deg from the observed
  direction, distance ratio <= 1.6, parallax <= 20 deg, source quality q >= 0.5); `low_quality`
  (geometrically supported but q < 0.5 or support == 1 — geometry only, excluded from photometric
  loss); `invalid` (everything else).
- Decision: `accept` if valid_frac >= 0.98 and lq <= 0.02; else `partial` if the largest 8-connected
  component of the mask is >= max(64×64, 10 % of the frame); else `reject`. Camera-level hard failures
  (distance ratio, view deviation, parallax) reject regardless of cropping.
- Judge crops on a block grid (B = 8), never per pixel: a point render samples the surface sparsely,
  so a per-pixel "all True" rectangle measures sampling density, not supported area.
- `supervision_ok = status != reject and mask non-empty`. Emit the mask with the file; the file alone
  is not a supervision target.
- Sanity numbers from this workspace: the 0.849-supported frame (previously rejected at 0.85) is
  `partial` + `usable` with a 142,874 px component; a 0.55-supported neighbour becomes usable at
  47,249 px where the old rule rejected it.

## 4. Envelope metric that survives real data

An **absolute** view-angle-to-normal gate rejects an aerial camera's own source pose (median 54 deg,
p90 78 deg when grazing the ground). Gate on the angle between the proposed view ray and the direction
the surface was actually observed from (mean of the per-point observation directions), max 25 deg.
Compute the support direction with the same sense as the camera ray (`camera − point`), and take the
first-hit support with a depth test (|z_proj − depth| <= 2 %), otherwise occluded points count.

## 5. Verification order that works

1. Self-render of a frame whose R is far from identity: coverage 1.0, depth residual < 2 %.
2. Source pose through the fixed construction: SSIM, roll.
3. Held-out frames of the same batch: coverage and depth residual.
4. Negative control with a *far* batch, not the adjacent one: the adjacent batch's seam frames pin it
   near the same origin, so coverage still looks right (0.48–0.95) and only the depth residual degrades.
