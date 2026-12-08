---
name: "derive-vggt-inference-batch-provenance"
description: "A chunked multi-view model (VGGT-style) produced caches/maps but no batch_id: derive per-batch provenance from the artifacts, verify it, build per-batch scenes and prove batch-local self-consistency with controls."
whenToUse: "When training/validation scenes must come from exactly one inference call, or an audit asks whether a merged map is cross-batch. Also when a cache mixes sliding-window chunks in their own coordinate frames."
metadata:
  evolvedFrom: "Session 2026-11-11 task task-mwc9q8ii-pmxk0o (BATCH-CONSISTENT-SCENES, GEOMETRY role): 104 streaming caches, 650 derived batches, reports/wp6/batch_consistent/"
  evolvedAt: "2026-11-11T15:39:29.957Z"
---

# Derive inference-batch provenance and prove batch-local consistency

Sliding-window inference (`chunks = [frames[i:i+W] for i in range(0, N, S)]`) writes
one array row per frame *per chunk*, so with `S < W` seam frames repeat and each
chunk is in its own coordinate frame. If the producer stored no `batch_id`, the
boundary is a derivation — derive it, then **verify it against the artifact**.

## 1. Find the parameters and prove them

- Read the producing script and its config; record `W` (window), `S` (step), `overlap = W - S`, with file:line.
- Verify per cache, without trusting the params:
  - predicted rows `len(range(0, N, S))`-loop size == `len(frame_ids)`;
  - every array row of one frame index carries one id; distinct indices have distinct ids;
  - each id repeats exactly as often as the windows predict.
- Do **not** compare against `str(i)`: caches keyed by manifest ids (e.g. `uzh/…`, `vpair/ref/…`) fail a numeric comparison. Compare the positional multiset.
- Result to report: `batches_derivation_verified / total`. A mismatch is a finding, not a nuisance.

## 2. Prove the copies are in different frames

For a frame that appears in two batches, compare its two stored poses:

- within-batch consecutive step vs same-frame cross-batch distance and rotation.
- Typical: step 0.011 vs seam gap 0.305 and 3.6° → the file has no common frame, so any map
  spanning chunks is a chained Sim3 merge. Quote both numbers; that is the evidence.

## 3. Per-batch scene manifest

Write one file per `(scene, batch)` with: `batch_id`, `frame_ids`, `K`, `R_cw`, `t_cw` in the
batch-local frame, depth-conf stats, per-frame support, occlusion-aware overlap, parallax,
split lists, and a `map_contract` block (`sim3_used: false`, `cross_batch_points: 0`,
`test_not_support`, which renders may be supervision).

Split **inside** the batch, interleaved (`p % 3` → train/val/test over canonical positions;
trailing overlap positions = context/support only). A block split fails on panning sequences:
frame 0 vs frame 31 overlap 0.000, so held-out frames get zero map support.

## 4. Batch-local map and held-out check

- Build the map from `train` + `context` rows only (test/val never support), then score the
  batch's own test frames: coverage of valid pixels and relative depth residual.
- Report positives per scene (e.g. 8/8 test frames, depth residual 0.2–1.7 %).

## 5. Controls, and the honest conclusion

- **Adjacent batch b+1**: its first frames are this batch's trailing frames, so its map lands
  near the same origin — coverage stays 0.48–0.95 and only depth residual degrades 7–100×.
  A naive merge looks correct at the seam.
- **Far batch (last window)**: coverage still 0.45–0.88, depth residual 0.085–0.26.
- Therefore **coverage is not a consistency gate** and a depth threshold overlaps between
  positive and control on some scenes. Enforce batch consistency by provenance (manifest
  `batch_id`), not by a geometric gate; say this explicitly instead of claiming the check rejects
  cross-batch maps.

## Traps that cost retries

- `np.load('x.npz')` returns `NpzFile`: **every** `d['depth']` access unpacks the whole member.
  Bind each member once before loops, or a 3 s/scene pass becomes minutes.
- `depth_conf` stored as float16: `np.nanmean` over 320×560 overflows to `inf`. Cast to float32.
- Overlap must project **frame i's** points into frame j. `P[j] @ R[j].T + t[j]` silently
  self-projects and yields a perfect 1.000 matrix.
- Resume by skipping scenes whose manifest already exists; rebuild the index by scanning files,
  so one crash mid-run does not force a full rebuild.

## Registry of what may train

Write a content-addressed registry (`path`, `bytes`, `sha256`, producer, reason) listing every
merged/mixed artifact as `training_forbidden` / `training_forbidden_as_map` / `reference_only`,
and the per-batch manifests as `training_allowed`. If the merged maps live outside your write
scope, keep the registry in your own manifest tree and note the sidecar as a scope follow-up.
