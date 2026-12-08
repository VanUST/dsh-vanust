---
name: "godot-gate-xvfb-socket-timeout-prestart"
description: "Run this Godot project's math/math-full gate or a windowed sheet when run-probe refuses scene probes with \"xvfb socket timeout\" even sequentially; prestart a display and pin PROBE_DISPLAY, and clear the reports/ class-cache poison."
metadata:
  evolvedFrom: "task-mw9du5f3-axk0m0: sequential math still refused Spawn/ArenaPlaytestSanity with xvfb socket timeout; a prestarted :77 plus PROBE_DISPLAY made the probes run, and `--import` had moved EnemyKinds to reports/balance_bak until reports/.gdignore."
  evolvedAt: "2026-11-09T21:24:29.060Z"
---

# Run the gate when scene probes are refused with "xvfb socket timeout"

The failure this prevents: reading `math`/`math-full` as a code red when every script probe is green and the only failures are scene probes refused in ~5.1 s with
`{"event":"probe.runner.refused","reason":"xvfb socket timeout"}` and `"outcomes":{"refused":N}`.
A refusal means nothing launched; it is not an assertion.

## 1. Recognise it

```sh
grep -oE '"event":"math.summary".*' math_fast.log | tail -1
```
Reads e.g. `"steps":58,"ok":54,"failed":["probe:Doctrine","probe:Style","probe:Print","probe:Spawn"],"outcomes":{"refused":4}`.
Each refused step is ~5,140 ms — the runner's 50×100 ms socket wait, not the probe's runtime.
`PROBE_WORKERS=1` still refuses, because the runner kills the previous per-probe Xvfb and the next `Xvfb :50` can lose the display before the socket appears.

## 2. Prestart a display and pin it

Run all of this in ONE bash call. The runner still spawns its own Xvfb on the pinned number; that spawn may fail because the server is already up, but the socket exists, so the runner proceeds and the engine uses the prestarted server.

```sh
cd <project>
mkdir -p /tmp/.X11-unix
rm -f /tmp/.X77-lock /tmp/.X11-unix/X77
(Xvfb :77 -screen 0 1280x720x24 -nolisten tcp > xvfb77.log 2>&1 &)
sleep 1
ls -l /tmp/.X11-unix/X77                 # must exist before the gate
PROBE_DISPLAY=:77 PROBE_WORKERS=1 PROBE_LOCK_WAIT=300 \
  node tools/tasks.mjs math-full > math_full.log 2>&1
echo "exit=$?"
grep -oE '"event":"math.summary".*' math_full.log | tail -1
pkill -f "Xvfb :77" || true
```

- `PROBE_DISPLAY` must be at least `:50` (the project's minimum).
- Keep `PROBE_WORKERS=1`; the gate is sequential on a shared host.
- Quote the full `math.summary` line; `"failed":[],"outcomes":{},"verdict":"ok"` is the pass.
- The same trick makes a windowed sheet run: `DISPLAY=:88 godot --path . --rendering-driver vulkan res://tools/<Sheet>.tscn` on a prestarted `Xvfb :88 -screen 0 1920x1080x24` when `node tools/run-probe.mjs` refuses.

## 3. Clear the reports/ class-cache poison after `--import`

`godot --headless --path . --import` scans `res://reports/` too. A backup `.gd` there with a duplicate
`class_name` (seen: `reports/balance_bak/enemy_kinds.gd` declaring `EnemyKinds`) rewrites
`.godot/global_script_class_cache.cfg` to the backup path, and every dependent probe then fails with
`Class "EnemyKinds" hides a global script class` / `Invalid access ... on Nil` — even though the domain
file is unchanged.

Fix and verify:

```sh
mv reports/<backup-dir> .scratch/<backup-dir>   # or add an empty reports/.gdignore
printf '' > reports/.gdignore
godot --headless --path . --import
sed -n "$(grep -n '"EnemyKinds"' .godot/global_script_class_cache.cfg | cut -d: -f1),+7p" \
  .godot/global_script_class_cache.cfg   # path must be res://domain/enemies/enemy_kinds.gd
```

`reports/.gdignore` only stops Godot's resource scan; `FileAccess` reads/writes under `reports/` still work, so probe-written JSON/PNG evidence is unaffected.

## 4. Save probes under a sandboxed agent host

A sandbox may deny `user://` writes (`FileAccess.open("user://x", WRITE)` returns null) even though the production save path is `user://`.
Test the same `save_to_path(path)`/`load_from_path(path)` code with a workspace path (`res://reports/...`) and prove persistence across two engine processes:

```sh
godot --headless --path . --script res://tools/probe_result.gd -- --save-write
godot --headless --path . --script res://tools/probe_result.gd -- --save-read
```

State plainly that the `user://` disk location itself was not exercised on that host.
