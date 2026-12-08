---
name: "godot-enemy-animation-proof"
description: "Prove enemy silhouettes, reload/dash motion and death FX through the real Godot drivers and rendered sheets."
whenToUse: "When adding or reviewing enemy visuals, projectiles, dash/wind-up animation or death effects in the Unnamed Godot project."
metadata:
  evolvedFrom: "Follow-up enemy fixes at e8a645e: degenerate Mote SDF and scene-autoload probe trap"
  evolvedAt: "2026-11-06T09:15:53.177Z"
---

# Godot enemy animation proof

Use this when adding or changing an enemy silhouette, movement animation, projectile tell or death effect in this Godot project.

1. Read the species row and the real production driver first: `EnemyKinds.kind_rows()`, the species file, `DashStep`, `EnemyFire` and `FxDirector.death`. Render through those drivers, not a second demo implementation.
2. Before trusting `AnimationSheet`, inspect `tools/anim_sheet.gd`: an option must be present in `KNOWN_OPTIONS` **and** copied into the `settings` dictionary passed to `subject.build`. Declaring `--kind`, `--charge` or `--motion` only in `KNOWN_OPTIONS` silently leaves the subject at its default. Check the sheet JSON for `subject_evidence`, `distinct_cells`, `identical_cells` and `failures`; `verdict: ok` alone does not prove the intended subject was drawn.
3. Capture the real motion:
   ```sh
   node tools/run-probe.mjs res://tools/AnimationSheet.tscn --      --subject=enemy --action=dasher --motion=dash      --frames=12 --columns=4 --window=2.2 --cell=512 --zoom=1.6      --out=reports/miniboss/design/
   ```
   For a reload, omit `--charge`: the enemy subject derives charge from the real reload duration. A fixed `--charge=0.65` pins one moment.
4. Capture a species-weighted death through the production `FxDirector`:
   ```sh
   node tools/run-probe.mjs res://tools/AnimationSheet.tscn --      --subject=weapon_moment --action=impact --kind=eye_canon --seed=0      --frames=8 --columns=4 --window=0.6 --cell=512      --out=reports/miniboss/design/eye_glitch_seed_0/
   ```
   Repeat with different `--seed` values when the effect must vary per kill. Compare structure, not only file hashes. Use separate output directories because the filename is derived from subject/action/window, not from kind or seed.
5. Grep every capture log for `SHADER ERROR` and `SCRIPT ERROR`; require zero. A failed shader can still leave a PNG and a misleading sheet verdict. Read the image itself before claiming the design works.
6. For numeric mechanics, run a temporary `SceneTree` probe through `node tools/run-probe.mjs res://tools/_probe_name.gd`, print one JSON object with actual muzzle/speed/charge/stretch/phase values, then remove the temporary script and `.uid`. Do not add a permanent test just for visual work.
7. Run `node tools/check-dead.mjs`, `node tools/check-docs.mjs`, `node tools/check-shader-terms.mjs`, then the full gate:
   ```sh
   PROBE_WORKERS=4 PROBE_LOCK_WAIT=240 node tools/tasks.mjs math
   ```
   Require `50/50, failed []` (or the current full count), inspect every failed probe, rerun after the last source edit, and only then commit and push.

Evidence: enemy redesign and randomized glitch death work, commits f06d708 and ba5de29.

## Traps found in this project

- A temporary probe that preloads SwarmRenderer must run as a normal .tscn scene, not as a bare SceneTree script: the bare path has no autoload Log and renderer compilation fails. Drive the probe from a Node._ready() and quit through get_tree().quit().
- A procedural triangle that shrinks to zero size needs an explicit degenerate guard. If both edge squared lengths are below 1e-7, return a positive distance; otherwise a near-zero determinant can classify the entire quad as inside for one frame. This was the Mote first-shot giant-triangle bug.
- When testing facing, read the final MultiMesh Transform2D and compare it with velocity.angle() during a dash; target.angle() alone does not catch a travel-facing regression.
