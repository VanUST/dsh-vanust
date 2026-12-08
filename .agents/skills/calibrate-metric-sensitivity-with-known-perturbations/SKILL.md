---
name: "calibrate-metric-sensitivity-with-known-perturbations"
description: "Before trusting an evaluation-metric suite, inject known perturbations and prove which metrics respond and which stay blind; require every expected response as a gate."
whenToUse: "Use when selecting or calibrating render/image/geometry quality metrics, or when a metric suite could pass by construction."
metadata:
  evolvedFrom: "task-mw9bpfjm-tbj8g6 WP5b render-quality metrics; reports/wp5b"
  evolvedAt: "2026-11-09T14:05:39.897Z"
---

# Calibrate metric sensitivity with known perturbations

Use this before accepting any image/geometry metric suite. A metric that never
changes under a known defect is not evidence.

## Steps

1. Fix one exact GT source and render it once. Build every condition from it
   (identity, each metric family's failure mode, downstream-context condition).
2. Inject at least: depth bias, depth noise, pose jitter, photometric shift,
   crop/occlusion (holes), fabricated validity (floaters). Add temporal noise
   for sequence metrics.
3. In config, declare expected direction per (condition, metric):
   up / down / flat, with per-metric deadband and min change.
   "flat" is a blind-spot assertion, not a missing expectation.
4. Gate on every expectation. Classify observed as up/down/flat/weak using
   min_up, min_down, deadband; "weak" fails. Persist sensitivity.csv and a
   metric x condition heatmap.
5. Assert the blind spots explicitly: photometric scores must not move under
   depth-only errors; geometry must not move under photometric-only errors;
   reprojection must not move under depth bias along the ray.
6. Encode the metric policy in both code and config: geometry/validity/
   coverage/occlusion primary; photometric masked + normalized secondary;
   downstream utility owned by its own work package, never reimplemented.
7. For cross-domain photometric scores, report masked and colour/gamma
   normalized values; report unmasked PSNR only as a diagnostic and show the
   domain-gap size with a background-replacement condition.
8. Rerun the same command to a second directory and compare metrics JSON
   excluding timestamp/runtime; equality is the reproducibility evidence.

## Failure this prevents

A metric suite that looks rigorous but cannot fail: PSNR/SSIM deciding renderer
acceptance, depth noise invisible to every photometric score, holes and floaters
hidden by masking, or a "calibrated" metric that was never perturbed.
