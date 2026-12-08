---
name: "godot-headless-accelerated-balance-run"
description: "Prove a Godot run-balance target (XP curve, cards, kills/XP per minute) with a fixed-step accelerated headless run of the real session and field, plus a negative control, without burning 18 real minutes or tripping the project's doc/dead-file gates."
whenToUse: "Use when a design target is stated in run minutes at a level/stat band and you must prove it from measurement: e.g. 'reaches 18-24 levels by 1080 s', 'XP comes from measured kills per minute', 'the old curve must miss the band'. Applies to this Godot project's `--script` probes and any SceneTree-based game with a fixed-step simulation."
metadata:
  evolvedFrom: "task-mw9dqgin-xw7o95 (XP curve and stat cards, commit 7edf5f6): docs gate rejected inline 'docs/design/...' references and a function without INPUTS/KEYWORDS, check-dead rejected an unregistered hand-run tool, and redirected logs in /tmp vanished between bash calls."
  evolvedAt: "2026-11-09T15:19:22.369Z"
---

# Fixed-step accelerated balance runs in Godot (DSH/this project)

Prove an 18-minute balance target in seconds by stepping the real simulation yourself instead of waiting on frames. The procedure below is what shipped commit `7edf5f6` (task `task-mw9dqgin-xw7o95`).

## 1. Write the instrument as a `SceneTree` script, not a scene

- `extends SceneTree`; put the work in `_initialize()` and call an `async` `_play()` that begins with `await process_frame`.
  A `--script` main loop runs `_initialize` before the tree exists: a node added there never gets `_ready`.
- Load the composition root at RUN time, not `preload`:
  `var run_script = load("res://app/run/run_session.gd")`. A `--script` main loop compiles preloads before the autoloads register, so preloading a file that names `Log` fails with "Identifier not found: Log".
- Instantiate the session, set its export `run_seed` / `circle_index` BEFORE `root.add_child(run)`, then `await process_frame` again so `_ready` has run (`director`, machine, circle clock exist).

## 2. Bind the production field, not a copy

```
var field = CombatFieldScript.new()
field.configure(RunArenaScript.ENEMY_COUNT, RunArenaScript.BULLET_COUNT, RunArenaScript.ARENA_RADIUS,
                RunArenaScript.SHOT_SPEED, RunArenaScript.STANDOFF, RunArenaScript.RESPAWN_DELAY)
field.set_run_seed(seed); field.build()
field.configure_weapons(WeaponCatalogueScript.default_loadout())
field.invincible = true          # existing dev seam; state it in the output, contacts still resolve
run.director.bind_combat(field)  # also applies the circle curve and binds the player
var draft = DraftLevelUpScript.new(seed); draft.bind(run.director.machine, field)  # no chooser => first card
```

No `SimulationRoot` in the session means no arena node/render build; the numbers still come from the production `CombatField` constants, the default loadout, the real director and the real draft.

## 3. Step the clock yourself

```
const STEP := 1.0 / 60.0
for i in steps:                    # steps = round(seconds / STEP)
    run.director.advance(STEP)     # circle curve + clock (gated on ACTIVE)
    field.update(STEP, Vector2.ZERO, field.weapons(), true, field.player.cadence)
    machine.advance(STEP)          # run elapsed
```

The draft answers each level gate synchronously (no chooser = first card), so the machine returns to ACTIVE between steps. Accumulate per-segment kills/XP as `+=` deltas, never `=`, or the last frame becomes the whole segment.

## 4. Print one JSON line and prove both directions

Include: config (seed, seconds, step, enemies, weapons, invincible), the run total (level, XP, kills, kills/min, XP/min), per-circle segments, draft picks, and the `run.state` line via `RunStateDump.of(view)`. Build `view` as a Dictionary `{run_seed, director, draft, hud: null, arena: {combat: field, entry: director.entry()}}` — `RunStateDump` duck-types that shape, so the quoted line is the product's own format.

Negative control: replay the SAME measured XP total through the old law in a small `_old_level()` helper (`5 * 1.18^n`), and also run the old code once if available. Quote both: "old law on this stream = level N", "actual old-curve run = level M".

## 5. Project gates that will bite

- `check-docs` FAILS any inline `##` comment that defers to a document (`## (docs/... .md §4)`). State the rule inline; the doc path belongs only in the header's prose if the checker allows it — safest is no `docs/` in comments.
- `check-docs` requires every new function to carry `## PURPOSE:` and `INPUTS:`/`OUTPUTS:`/`KEYWORDS:` lines (or a `## Mechanical:` note). A trimmed PURPOSE-only block fails.
- `check-dead --strict` flags a new hand-run tool as unreachable. Register it in `tools/check-dead-files.mjs` `TOOL_ENTRY` with its launch command; do NOT add it to `probe-list.mjs` unless the gate count is meant to change (a hand-run measurement is not a gate step, and the acceptance usually pins the 65/65 count).
- Keep `tools/` files at or under 500 lines (`docs/specs/No_superfiles.spec.md`).

## 6. DSH trap: /tmp is per-command

Each bash tool call gets its own `/tmp`; a log written to `/tmp/x.log` by a background job is NOT readable from a later call. Redirect into the workspace (`xp_run_1080.log`, `math_full.log`) and delete it before commit (or keep it under a reports path). This cost a full 1080 s re-run here.

## 7. Fill the curve from the measurement

- Measure the baseline first (e.g. 600 s Limbo: kills and XP per minute), then pick the per-level cost table so the run's measured/estimated total XP lands mid-band, not on the edge.
- Use an authored `const LEVEL_COSTS := [...]` table with a documented tail (repeat the last cost after the table), not a single `base * growth^n` constant: a designer can edit one level and the tail is explicit.
- Iterate once: changing the curve changes how many `experience_rate` picks the run takes, so the XP total is curve-dependent. Re-run, then recentre the table. Two iterations were enough here (level 18 edge -> level 20 mid-band).
- If the encounter/difficulty data is being changed by another agent, quote the Limbo-only 0-N rate AND the current real run, and state plainly that the fit must be re-measured after the window/pressure change. Extrapolate 2x for a doubled window as a sanity check, and say so.

## Failure this prevents

An 18-minute balance claim made by eye or by a 20 s sample, a curve that lands on the band edge, and three avoidable gate reds (inline doc references, a function contract, an unregistered tool) discovered only after a 3.5-minute full gate run.
