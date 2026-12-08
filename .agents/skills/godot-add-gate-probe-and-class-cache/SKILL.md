---
name: "godot-add-gate-probe-and-class-cache"
description: Add a headless probe or case module to this Godot project's gate under the 500-line ceiling, and tell a real red from a shared-tree sibling's mid-edit; budget and class-cache traps.
metadata:
  evolvedFrom: "agent-session"
  evolvedAt: "2026-11-09T18:08:35.384Z"
---

---
name: "godot-add-gate-probe-and-class-cache"
description: "Add a new headless probe or a case module to this Godot project's gate, keep it under the 500-line ceiling, and tell a real red from a shared-tree sibling's mid-edit; includes the fast/full probe-budget pattern, the aim/liveness traps, the marked-spawn column seam and the case-module split."
metadata:
  evolvedFrom: "task-mw9dqgdc-fukn2p (f530d05), task-mw9dqgg5-ny24z0 (459b105), task-mw9iwi69-tj05pn (513bab5) and task-mw9iwi9e-zwwtv2 (513bab5): new class_name files failed --check-only until --import; probe-list.mjs registration moved the gate 66 -> 67; scene probes were refused by xvfb under a second agent; a scratch .gd failed check-dead; the 18-minute proof needed a --full mode; the clear-condition fix needed a per-row encounter mark plus a probe that ages rows past SpawnWindow or damage silently refuses the kill; the encounter probe hit 494/500 lines and had to split its death case into a sibling module; a standalone probe went red on a sibling's half-finished combat_field.gd while math-full had just passed."
  evolvedAt: "2026-11-09T18:20:00.000Z"
---

# Add a gate probe or a new class_name (Godot 4.7, this project, DSH)

The failure this prevents: new-byte files the gate cannot see (class cache), a probe that never runs (not in the roster), a full gate red for a reason that is not the code (Xvfb refused under load), an accelerated proof that blows the probe timeout or stalls on the field's aim, a per-entity count that looks right until an ambient body dies, and a new case that cannot fit under the line ceiling.

## 1. A new `class_name` script is invisible to `--check-only` until the editor cache is rebuilt

`godot --headless --path . --check-only --script res://domain/run/run_config.gd` fails with
`Compile Error: Identifier not found: RunConfig` when the file declares `class_name RunConfig`.
This is not a syntax error; `.godot/global_script_class_cache.cfg` has not registered the name yet.

Fix, once after creating/renaming any `class_name` file:

```sh
timeout 240 godot --headless --path . --import
grep -n "RunConfig" .godot/global_script_class_cache.cfg   # confirms registration
```

Then re-run `--check-only`. Expect `ERROR: Failed to open log file for writing: user://logs/godot.log`
from this sandbox — ignore it; it is not a compile error. A file that names the `Log` autoload still
fails `--check-only --script` by design; prove it with a real scene boot instead.

`--import` also writes the engine UID sidecar (`<file>.gd.uid`). This project commits those sidecars:
stage `new.gd` AND `new.gd.uid`.

## 2. Register a headless probe in one place

- Write `tools/probe_<subject>.gd`, `extends SceneTree`.
- Add its `res://tools/probe_<subject>.gd` path to `PROBES` in `tools/probe-list.mjs`.
- Every `.gd` entry is automatically in BOTH gates (`PROBES_FAST = PROBES.filter(p => p.endsWith('.gd') || FAST_SCENE_PROBES.includes(p))`). Nothing else to register.
- The gate's step count moves (50/65 -> 51/66 -> 52/67 across waves). Report the new count; do not hide the probe to keep an old number.
- File/function doc contract: the header needs `PURPOSE:`, `INPUTS:`, `OUTPUTS:`, `KEYWORDS:`; every top-level function needs the same four (or a one-line `## Mechanical:`). No `docs/...` or `*.md` in an inline `##` comment — `check-docs` fails that.
- `tools/*.gd` is a CODE file: keep it <= 500 lines and make sure it is reached from `probe-list.mjs`, another tool, or a caller, or `check-dead --strict` reports `dead-tools`/`DEAD_DECL`. New debug methods no UI calls yet are DEAD_DECL until a probe calls them.

## 3. Do not leave scratch `.gd` files in the tree

`check-docs` skips hidden directories, but `check-dead` does NOT: a throwaway
`.scratch/test_boot.gd` produced `DEAD_FILE .scratch/test_boot.gd` and failed the gate.
Keep scratch scripts outside the project or delete them before the gate. `.scratch/` is gitignored but
still walked.

## 4. math-full scene probes are refused, not failed, when the host is shared

Symptom in the summary: `"outcomes":{"refused":19}` and each scene probe takes ~5.2 s with
`note: "refused before launching: xvfb socket timeout"`. The probe runner spawns its own `Xvfb` and
waits 50 x 100 ms for `/tmp/.X11-unix/X<n>`; under a second gate/agent, or a loaded host, the socket
misses that 5 s window.

- `mkdir -p /tmp/.X11-unix` in the SAME bash call as the gate (each DSH bash call has a private /tmp).
- Run the gate only on a quiet tree. Check first: `ps -eo pid,cmd | grep -E "godot|tasks.mjs" | grep -v grep`.
- Do not loop. Prove one scene probe by hand (`node tools/run-probe.mjs res://tools/SpawnProbe.tscn`) and report the exact refusal text; the same command returns all-green on the quiet tree.
- Quote the summary line: `{"event":"math.summary","steps":67,"ok":67,"failed":[],...,"verdict":"ok"}`.

## 5. Prove the probe can fail before you report it green

Mutate the production seam the probe measures (e.g. `return true` from a guard it pins, or restore the old count), run the probe by hand, confirm exit 1 and that the failure names the measured seam, then restore and re-run for exit 0. A probe added in the same change as its subject has never been seen red otherwise.

When the regression the case exists to catch is IN THE FIXTURE (the encounter probe's counter host used to answer `spawn_batch` with 0, so the "instant kill" case never placed a body), mutate the fixture for the negative control: make `spawn_batch` `return 0`, expect `the instant case placed 0 body(ies) ...`, restore. That proves the assertion catches the exact blind spot, not just some other failure.

## 6. A slow acceptance proof belongs behind a `--full` flag, not in the gate

- Default mode: a COMPRESSED copy of the authored data (shorter windows, thinner ambient population) on the real production objects, so the gate exercises the same code in seconds.
- `--full`: the authored data for the real duration, run by hand and quoted. One probe, one verdict path, two budgets; put `"mode": "fast"|"full"` in the evidence.
- Budget from measurement: a full field update is ~1.3 ms per step at ~50 live bodies here. 1080 s at 15 Hz ~= 2 minutes; at 30/60 Hz it blows the probe runner's 120 s timeout. Compress time with a coarser step before cutting the simulated duration.
- Run the slow mode with a long timeout/background; keep it out of `tools/tasks.mjs`.

## 7. When an accelerated proof stalls, the field's aim is usually the cause

`WeaponType.AimResolution.CLOSEST` means a stationary probe never damages a hold-range threat while chaff is nearer: `alive_by_kind` shows the eye canon/dasher alive forever and the milestone never clears. Two production-shaped fixes:

- The accelerated walker moves the target toward the priority threat at the actor's authored speed (`field.update(dt, target, ...)` takes the player's position), so the hold-range body becomes nearest.
- An encounter throttles the automatic stream (rate 0, cap low) while it owns the field, then restores the row's pressure on clear; otherwise the replacement queue refills chaff around the player forever.
- Clear a milestone on the bodies it placed, not on every body of those kinds (section 9).

## 8. A per-entity identity in a packed swarm is a COLUMN, and its probe must age past the spawn window

When a count must distinguish "the bodies I placed" from "every body of that kind", add a row column to `SwarmState`, not a parallel dictionary keyed by index (indices move under compaction).

- `var encounter_marks := PackedByteArray()` with a doc line; `encounter_marks.append(0)` in `spawn`; a `mark(index, value)` setter; and the column MUST be enumerated in `SwarmCompaction.compact` (declare `kept_marks`, append it in the copy loop, assign it back). The compaction file is the one place columns are listed.
- `CombatField.spawn_enemy(state, index, kind_id, mark := 0)` stamps `state.mark(slot, mark)` after the bake, `spawn_many(kind_id, count, mark := 0)` passes it, and `marked_alive(mark, kind_id = -1)` counts live rows. Optional params keep every existing caller source-compatible.
- Keep the CONSUMER's arithmetic unchanged: make the host's `alive_of` answer marked rows only. The director's existing "count back to its pre-wave baseline" comparison then counts the wave, with no state-machine edit.
- Cost here: ~27 lines in `combat_field.gd` and ~16 in `swarm_state.gd`, both already excused debt files — under the 50-line combat-field budget.

Probe trap that cost a retry: a freshly spawned row is inside `SpawnWindow`, so `enemies.damage(...)` refuses the kill and the case silently measures an untouched field. Set `field.enemies.ages[index] = 1.0` on every row after the spawn, and count a death only when `is_alive(index)` is false AFTER `damage`. Then prove the case red by restoring the old unmarked count; the expected failure names the bug ("ambient deaths cleared the milestone ... with N marked body(ies) alive").

## 9. A probe at the 500-line ceiling gets the new case in a sibling module, not in its own file

`tools/probe_encounter.gd` was 494 lines, so a real death case could not fit under `LINE_CEILING=500` without deleting documentation. Split by SUBJECT, following the sibling already in the tree: `tools/encounter_clear_case.gd` exports `class_name EncounterClearCase` and a static `run() -> Dictionary`; the probe preloads it, calls `run()`, stores the result in `_evidence`, and turns `ok=false` into one `_fail(failure)`.

- New `tools/encounter_death_case.gd`: `class_name EncounterDeathCase extends RefCounted`, a static `run()` with the same `{ok, failure, measurements...}` shape, its own `PURPOSE/INPUTS/OUTPUTS/KEYWORDS`, and one-line `## Mechanical:` on every helper.
- Keep the probe's check name and evidence key (`_evidence["death"]`) unchanged, so acceptance text and the audit trail do not move.
- Reachability: the probe's `preload("res://tools/encounter_death_case.gd")` satisfies `check-dead` (DEAD_FILE/DEAD_TOOL). The module is not `probe_*.gd`, so `UNREGISTERED_PROBE` does not apply, and nothing needs a `probe-list.mjs` entry.
- A `class_name` module reached only through a path `preload` does not need the global class cache, but `godot --headless --path . --import` still writes its `.uid` sidecar; stage it with the module.
- Verify the line count after the edit (`wc -l`), not before: 489 + a 173-line module is one file well under the ceiling and one probe still green.

## 10. A probe red on a file you did not touch is a sibling's mid-edit, not your regression

In this shared working tree a standalone probe went red with `Parse Error: Identifier "GUARD_ID" not declared` in `domain/combat/combat_field.gd`, `Invalid call. Nonexistent function 'new' in base 'GDScript'` in every case that builds a `CombatField`, and `evidence.death == {}` — while the same probe had passed inside math-full minutes earlier.

- Read the FIRST error, not the cascade: a parse error in production code makes every dependent script fail to load, so every case that constructs it returns a stub and the failure list is huge, late and mostly noise.
- `git status --porcelain <file>`, `stat -c '%y %s' <file>`, and `grep` for the undeclared symbol. If the symbol is gone, the sibling has settled; wait, then re-run.
- Do NOT `git checkout` their file: that destroys another agent's uncommitted work. Restore only files you mutated yourself (and keep backups in the WORKSPACE, not `/tmp`: each DSH bash call gets a private `/tmp`).
- `git log` may move under you (HEAD moved from `513bab5` to a sibling's `283894a` mid-task). Claim the gate verdict from the run whose log you kept, and confirm the final tree with a standalone re-run once it is quiet.
- Same hazard as section 4, one layer down: the host is shared, so a red naming a file outside your diff is provisional until the tree is quiet.
