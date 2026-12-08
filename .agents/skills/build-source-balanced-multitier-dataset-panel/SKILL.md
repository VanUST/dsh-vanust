---
name: "build-source-balanced-multitier-dataset-panel"
description: "Build a multi-source dataset panel with source-disjoint splits and A/B/C tiers: assign whole sources to splits, pick a role with enough frames, gate K-changing blocks on K availability, dedupe hashes, never fabricate K/pose."
whenToUse: "Use when a dataset must cover many source families (not one dataset) with per-source counts, tiers, leakage checks and augmentation that is legal for the available calibration."
metadata:
  evolvedFrom: "task-mwargjat-byluev STAGE4-SIM corpus dataset; reports/wp4/stage4_dataset"
  evolvedAt: "2026-11-10T14:46:21.760Z"
---

# Build a source-balanced multi-tier dataset panel

Use when the requirement is breadth across source families, not one dataset.

## Steps

1. Enumerate source families from the manifests themselves (sources.json and
   split plans), plus the named extras (VPAIR sample/full, TUM, TartanAir,
   synthetic, Stage 3 render). Keep zero-media families in the manifest with
   selected=0 instead of silently dropping them.
2. Make the source the split unit: assign each family wholly to train/val/test.
   For each family choose a manifest role that has enough frames (>= the
   minimum panel size); map dev->train, calibration->val, final->test. This
   preserves role semantics without putting one source in two splits.
3. Select up to max_per_source frames deterministically (hash of frame_id),
   dedupe by media sha256 globally, and record selected/media_total per source.
4. Gate augmentations by tier:
   - A: K + depth/pose -> export K,R,t,depth,XYZ,point_id and allow K-changing
     crop/partial.
   - B: K known, no depth/pose -> export K, allow crop/partial, no pose.
   - C: no K/pose/depth -> photometry/noise/K-independent defocus only; never
     export K and never crop.
5. Save per side: RGB, mask, validity, available geometry, plan, measured
   severity records, split, pair/side/block seeds. Store absent fields as
   absent, not as fake identity K/pose.
6. Check: all declared families represented (zero-media reported), 8-16 per
   source where available, source-disjoint splits, duplicate hashes, tier
   field contract, positive severity, side/block/split seed collisions.
7. Negative controls must inject the fault: duplicate a source into two splits,
   append a duplicate hash, reuse a plan on the same side, shift K by 40 px.
8. Reuse the previous product gate for the full simulator chain and copy its
   degradation curves; do not claim Stage 5 utility from the dataset.

## Failure this prevents

A panel that looks broad but loads one family, leaks a source across splits,
fabricates K for uncalibrated sources, or silently drops families with zero
media.
