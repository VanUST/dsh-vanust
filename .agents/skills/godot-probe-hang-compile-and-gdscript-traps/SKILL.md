---
name: "godot-probe-hang-compile-and-gdscript-traps"
description: "A Godot script probe that hangs to its timeout, or reports zero measurements, after an edit to an app composition file: read the first SCRIPT ERROR, make the probe load the real scene, and avoid RefCounted.free()/lambda-capture traps."
metadata:
  evolvedFrom: "task-mw9du59r-5mljox (commit 62b63b0): probe_economy timed out at 127 s twice; the cause was `Identifier \"page\" not declared` in app/run/run_session_compose.gd, which only compiled when the probe loaded RunSession.tscn. Also CombatField.free() (RefCounted) aborted a case, and a lambda `kills += 1` always reported 0."
  evolvedAt: "2026-11-09T22:13:51.323Z"
---

---
name: godot-probe-hang-compile-and-gdscript-traps
description: A Godot script probe that hangs to its timeout, or reports zero measurements, after an edit to an app composition file: read the first SCRIPT ERROR, make the probe load the real scene, and avoid RefCounted.free()/lambda-capture traps.
---

# A hanging Godot probe is usually a compile error, and a zero count is usually a captured local

This project's probe runner kills a script probe at its timeout. A probe that never reaches its own
`quit()` therefore looks exactly like a slow probe. Three failures cost a retry each; check them in
this order.

## 1. A compile error in a file the probe never loads hangs the probe

A `--script` probe that only preloads domain modules does NOT compile the app composition files.
After editing `app/run/run_session_compose.gd` (or any file reached only by `RunSession.tscn`), the
probe runs, `preload` resolves, then the first call into the uncompiled file throws, GDScript aborts
`_run()`, and `quit()` is never reached. The runner reports `timed_out` at 120 s.

Symptom in the summary: `"outcomes":{"timed_out":1}` and the step's `ms` is the timeout, while the
process used seconds of CPU (`time` shows `user 0m2s` against `real 3m0s`).

Fix:
```sh
# run it unfiltered and read the FIRST script error, not the JSON line
timeout 120 godot --headless --path . --script res://tools/probe_economy.gd > /tmp/probe.log 2>&1
grep -nE 'SCRIPT ERROR|Parse Error' /tmp/probe.log | head
```
Then make the probe actually load the composition scene it depends on, so this class of error is a
one-second red instead of a timeout:
```gdscript
var scene = load("res://app/run/RunSession.tscn").instantiate()
root.add_child(scene)
await process_frame
```
Keep that live-session case in the probe (it was ~6 s here) and assert the composed objects exist.

## 2. `free()` on a RefCounted aborts the case silently

`CombatField`, `StatResolver`, `RewardTrack` and every `RefCounted` object free themselves. Calling
`field.free()` raises `Can't free a RefCounted object`, aborts the function before its return, and the
probe then reports a case with no verdict. Only `Node` subclasses (`Control`, `CanvasLayer`, the plate
and page nodes) take `free()`.

Make the probe's case runner refuse a missing verdict:
```gdscript
if case_result == null or not case_result.has("ok"):
    _fail("%s: the case returned no verdict" % name)
```

## 3. A lambda captures its locals by value, so a counter stays zero

```gdscript
var kills := 0
field.enemy_killed.connect(func(_at, _kind, _xp): kills += 1)   # kills stays 0
```

Put mutable state in a container (`var kills := [0]`, then `kills[0] += 1`) or on an object. This
also means a loop variable captured inside a `for` in a closure is the value at creation — fine for a
button index, not fine for a shared accumulator.

## 4. Keeping a file at the 500-line ceiling

When a one-condition change would add a line to a file at exactly 500 lines, join the condition on one
line instead of wrapping it (GDScript has no line-length check); a wrapped condition makes it 501 and
`check-docs` fails. For a probe that outgrew the ceiling, split cases into sibling `class_name` modules
with a static `run() -> {ok, failure, evidence}` and keep the probe as the roster (the
`godot-add-gate-probe-and-class-cache` skill covers registration and UID sidecars).
