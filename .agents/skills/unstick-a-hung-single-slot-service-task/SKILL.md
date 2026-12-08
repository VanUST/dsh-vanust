---
name: "unstick-a-hung-single-slot-service-task"
description: "A single-slot worker service hangs on one task (busy forever, tasks_done=0, CPU pinned, queue frozen): name the non-returning call, move probes off the task path, add a killable per-task budget, and prove the queue drains."
metadata:
  evolvedFrom: "task-mwjgpgyc-k0evei (watermark-detector hang on the autolabel stand, 2026-11-16): 64 frozen WATERMARK_QUEUED, /readyz busy with tasks_done=0 at 504-593% CPU; fix moved the PaddleOCR probe to a daemon thread and added _run_task_isolated with WM_TASK_BUDGET_S; drain proved 64→57 and two scenes stored."
  evolvedAt: "2026-11-16T16:30:58.582Z"
---

# Unstick a hung single-slot service task

Use when a worker service reports `/readyz` busy with `tasks_in_flight=1`, `tasks_done=0` and pinned CPU for many minutes while its queue (orchestrator `WATERMARK_QUEUED`-style counter) stays frozen. Restarting the service clears it for ~10 minutes and then it hangs again: a restart is a symptom fix.

## 1. Reproduce, do not assume
Quote two samples ~60 s apart: `/readyz` body (`status`, `running_task`, `tasks_in_flight`, `tasks_done`), `docker stats --no-stream` CPU, and the orchestrator's `tasks_by_state`. Same `running_task` + `tasks_done=0` + same queue number = a hang, not slowness.

## 2. Find the call that never returns (in the code, not in the log)
Read the whole path: the endpoint that takes the single-slot lock → the worker function → every library call inside it. The usual shape:
- the service latches a broken dependency (e.g. 3 consecutive exceptions),
- a "periodic retry/probe" inside the request path then calls the broken library again,
- that single call never returns (C extension spinning, 3-6 cores), so the `finally` that releases the slot never runs.

Grep for the latch and for what happens on the retry branch. Quote the exact function and line, plus the log line that maps to it.

## 3. Two-part fix (both in the service, both additive)

**(a) Move any probe/retry off the task path.** After the latch, return the degraded result immediately and start the probe in a daemon thread, one at a time:

```python
self._probe_in_flight = False
self._probe_lock = threading.Lock()

def _start_background_probe(self, image):
    with self._probe_lock:
        if self._probe_in_flight:
            return
        self._probe_in_flight = True
    frame = None if image is None else image.copy()
    def _probe():
        try:
            self._call_the_broken_library(frame)   # may hang: costs a thread, nothing else
            self.consecutive_failures = 0
        except Exception as exc:
            self.last_error = f"{type(exc).__name__}: {exc}"
        finally:
            self._probe_in_flight = False
    threading.Thread(target=_probe, name="probe", daemon=True).start()
```
A hung probe keeps the flag true, so no second probe and no task ever waits on one.

**(b) A per-task budget with a killable worker.** A thread cannot be killed; a process can. Run the task in a forked child and kill it on overrun:

```python
BUDGET_S = float(os.environ.get("WM_TASK_BUDGET_S", "600"))   # name it, justify it: 3-5x the slowest legitimate task

def _child_main(envelope_dict, queue):
    logging.getLogger().handlers.clear()      # fork of a threaded server can inherit a held log lock
    try:
        queue.put(_run_task(TaskEnvelope(**envelope_dict)))
    except BaseException as exc:
        queue.put({"status": "failed", "error": {"code": "PIPELINE_FAILED", "message": f"{type(exc).__name__}: {exc}"}})

def _run_task_isolated(envelope):
    ctx = multiprocessing.get_context("fork")       # fork inherits the warm model; only safe if no CUDA state
    q = ctx.Queue(); p = ctx.Process(target=_child_main, args=(envelope.model_dump(), q), daemon=True)
    p.start(); p.join(BUDGET_S)
    if p.is_alive():
        p.kill(); p.join(15)
        return {"status": "failed", "error": {"code": "TASK_TIMEOUT", "message": f"task exceeded the {BUDGET_S:.0f}s budget"}}
    return q.get(timeout=5) if not q.empty() else {"status": "failed", "error": {"code": "PIPELINE_FAILED", "message": "no payload"}}
```

Keep the service state (`running_task`, `tasks_done`, `last_error`) in the **parent**: a forked child's writes are copy-on-write and never reach it — that is also why a killed child can never leave the slot looking busy. Log success/failure **in the parent** (the child cleared its handlers), e.g. `task complete task=… scene=… seconds=…`.

## 4. Prove it, four quotes
1. **Timeout**: recreate with a temp compose override (`/tmp/budget.yml` → `WM_TASK_BUDGET_S: "2"`, passed with an extra `-f`), let one task dispatch: `task timeout … budget=2s`, `task failed … code=TASK_TIMEOUT`, orchestrator `callback failure recorded … code=TASK_TIMEOUT` then `retry scheduled`, and `/readyz` two seconds later shows a *different* `running_task` (slot freed, no zombie). Remove the override and recreate to restore the shipped default.
2. **Normal task inside the budget**: `task complete … seconds=151.7` with a 600 s budget.
3. **Drain**: the orchestrator's queue counter falls (64 → 63 → 62 …) and `PENDING_REVIEW`/stored scenes rise, with `v3_store_done scene_id=…` lines.
4. **Clean start**: `/readyz` on the new image, and `make verify-deployed` exit 0.

## Traps that cost a cycle
- `classic_build.sh` has no recipe for every service (`classic-build: no minimal-context recipe for 'watermark-detector'`); fall back to `scripts/build_services.sh <svc>` (offline recipe).
- `make mirror` exits 23 on root-owned container outputs (`reports/…/results/*`): chown them in a throwaway container first (announced stand write).
- After a mirror, `make verify-deployed` goes red on **other** services whose sources another agent edited — that is the gate working, not your bug; rebuild them or state the red.
- Forking a CUDA-initialized process is unsafe; check that the child touches only CPU code (grep for torch/cuda in the module first).
