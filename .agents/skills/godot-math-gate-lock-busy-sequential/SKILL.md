---
name: "godot-math-gate-lock-busy-sequential"
description: "When this Godot project's math/math-full gate fails with lock_busy and could_not_run despite every launched probe passing, rerun it sequentially with PROBE_WORKERS=1 and a longer PROBE_LOCK_WAIT and quote the summary line."
whenToUse: "Use when `node tools/tasks.mjs math` or `math-full` fails with `lock_busy`/`could_not_run` or ~30 s step durations, or when a new probe passes in the pool but the gate is red for steps that never launched."
metadata:
  evolvedFrom: "task-mw9du572-mu6pbu (commit 2336d6a): default-worker math failed with lock_busy=6/could_not_run=22; PROBE_WORKERS=1 PROBE_LOCK_WAIT=180 gave math 56/56 and math-full 71/71 green, and the SCRIPT ERROR false-green was found on probe_doctrine_laws."
  evolvedAt: "2026-11-09T19:05:18.715Z"
---

# Run the math gate when the probe pool hits `lock_busy`

The failure this prevents: reading a gate red as a code regression when it is the probe pool's engine lock timing out. On a quiet host the default pool (4–16 workers) can report `failed: [probe:probe_stats, probe:probe_gates, ...]` with `outcomes: {"lock_busy":6,"could_not_run":22}` and `ms: 30242` for steps that never launched — while the 28 probes that did run are all `verdict: ok`.

## 1. Recognise the shape

In the gate log (`node tools/tasks.mjs math > .math-fast.log 2>&1`):

- `{"event":"math.summary",...,"outcomes":{"lock_busy":N,"could_not_run":M},"verdict":"failed"}`
- failed steps whose duration is ~30000 ms (the lock wait), not their real runtime
- `{"event":"math.failure","status":2,"outcome":"lock_busy","note":"another run holds it ... nothing was launched"}`
- an `engine.lock` holder naming the first probe that took the machine-wide lock (script probes and hidden-desktop probes share `/tmp/unnamed-probe-machine.lock`)

A refusal is not a failed assertion: `failures` is empty and nothing ran.

## 2. Confirm the tree is quiet, then run the same target sequentially

```sh
ps -eo pid,cmd | grep -E "godot|tasks.mjs" | grep -v grep   # must print nothing
mkdir -p /tmp/.X11-unix                                     # same bash call as the gate
PROBE_WORKERS=1 PROBE_LOCK_WAIT=180 node tools/tasks.mjs math > .math-fast.log 2>&1
echo "exit=$?"
```

`PROBE_WORKERS=1` is documented by `tools/gate.mjs` as reproducing the strictly sequential order; `PROBE_LOCK_WAIT` is read by `tools/engine-lock.mjs` and widens the 30 s wait. The sequential pass is the canonical evidence on a shared/loaded host; do not delete or weaken a probe to make the pool pass.

## 3. Quote the summary line, not the tail

```sh
grep -oE '"event":"math.summary".*' .math-fast.log | tail -1
```

A pass reads `"steps":56,"ok":56,"failed":[],"outcomes":{},"verdict":"ok"`; the complete gate `math-full` reads 71/71 with `"outcomes":{}`. Exit code 0.

## 4. Watch for the false-green SCRIPT ERROR

A `--script` probe that hits a runtime `SCRIPT ERROR` can still print `"verdict":"ok"` because the error aborted the check before its `_fail`. Grep the log for `SCRIPT ERROR`/`Parse Error` and make every risky check fail explicitly (`if player_shots == null: _fail(...); return`). Evidence: this task's first `probe_doctrine_laws` run printed `verdict:ok` with `SCRIPT ERROR: Nonexistent function 'alive_count' in base 'Nil'` and no `unbound_tempo` evidence; the guard turned it into a real red that the repeat fix then cleared.
