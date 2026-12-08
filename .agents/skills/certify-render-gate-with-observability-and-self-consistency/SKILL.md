---
name: "certify-render-gate-with-observability-and-self-consistency"
description: "Before claiming a held-out render/navigation gate is fail-capable: derive the pose tolerance from map self-consistency at a known pose and gate units by matching-free map observability."
whenToUse: "A stage gate claims \"renders/feature X help on new viewpoints\" over held-out frames of a reconstructed 3D map, and a positive control (a render at the query's own pose) must reach a pass rate before any verdict."
metadata:
  evolvedFrom: "DSH task task-mweyhy2v-yis5d9 (STAGE6-BLOCKSPLIT), reports/wp6/stage6_block/REPORT.md: temporal block split gave pooled nearest-support overlap 0.000-0.888 (p50 0.158) yet the positive control was 0.417 over all units and 1.000 over the 9 units the reduced map could observe; A was saturated 9/9 on exactly those units."
  evolvedAt: "2026-11-13T12:57:34.147Z"
---

# Certify a render gate with observability and self-consistency

Use when a gate says "renders help on new viewpoints" and you must prove the metric can fail before reading an A/B result. Two independent blockers must be measured first.

## 1. The translation tolerance is a measurement, not a constant

A fixed "5 % of scene extent" gate can be tighter than the pipeline's own accuracy, so a positive control fails for reasons that have nothing to do with the gallery.

1. Pick **calibration frames that are not eval units** (e.g. support-block frames), and for each: build the map **minus that frame's own points** (`mask = src_frame != i`), render at exactly that frame's pose, and run the SAME matcher + PnP with the real frame as query.
2. Record `|centre_pnp - centre_true| / scene_scale` per frame.
3. Derive `tol = clip(safety * p95(errors), [floor, ceiling])` with the rule written into the config BEFORE the run (safety 1.5, floor 0.03, ceiling 0.25 worked). Log the derived number in the strata stage and refuse the A/B stage if it is missing.
4. **Pick the scene scale from the map, not from the support cameras.** With a contiguous block support, the camera bbox is the baseline (measured: 0.218 vs map diagonal 2.220, 10x), and every `trans_rel` becomes meaningless. Use the reduced map's bbox diagonal.
5. Report PnP conditioning (smallest/largest singular value of the inlier covariance) **per unit as a diagnostic**; a `>= 1e-3` gate removes correct estimates on near-planar inliers. Never gate on it in the same run you are calibrating.

## 2. A hard held-out block is often outside the map's coverage

A block/strided split makes overlap collapse, but the collapse comes from the map not seeing what the query sees. Then nobody localises the unit: the oracle render at the query's own pose is empty, 0 matches, 0 inliers.

1. For every query render the reduced map **at the query's own pose** and measure, **without matching**, the fraction of the query's sampled 3D points that land on valid pixels of that render. This is `oracle_visible_overlap`.
2. Pre-register a threshold (the same number as your retrieval admissibility, e.g. 0.30) and split units into gate units and unobservable units. Report both counts, the per-unit value, and the excluded list.
3. Require the positive control to reach its rate on the **gate units**, and report the all-unit value next to it. A 0.417-overall / 1.000-on-observable pair is the expected signature of a coverage-limited split, not a broken metric.

## 3. What to say when the gate still cannot fail

If every gate unit is solved by the real-gallery baseline, say "still not fail-capable" and name the reason: observability and real-gallery matchability are the same quantity on this material, so a set hard in overlap and a set an oracle can certify are near-disjoint. Do not lower the observability threshold to manufacture a verdict; that is re-tuning after seeing results.

## 4. Controls that do not survive a mixture gallery

With A = real support frames and B = A + renders (a **mixture**, never a swap), an "images permuted across entries" control stops failing: the real half still matches, and consecutive support frames are near-duplicates. Measured: shuffled control 0.292 vs the required <= 0.05. Permute images **across scenes/batches** instead, and keep the garbage and wrong-scene controls, which do fail as required (0.000).

## 5. Order of operations that keeps the claim honest

config (split + rules) -> strata/tier maps -> calibration -> derived tolerance -> gate-unit selection -> A/B -> controls -> verdict. Log config sha256+mtime in every stage line and refuse the A/B stage on a changed config hash; that is what makes "pre-registered" checkable rather than asserted.
