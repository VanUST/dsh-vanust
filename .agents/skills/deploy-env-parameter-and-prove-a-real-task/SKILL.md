---
name: "deploy-env-parameter-and-prove-a-real-task"
description: "Deploying a service that gained an environment-driven parameter: prove it through a real task, because green health and a unit test passing the value explicitly both miss the env→frozen-dataclass path."
whenToUse: "Use when a deploy adds or changes a parameter read from the environment — especially on a dataclass or config object — and especially when the service is a single-slot worker whose health can look fine while every job fails."
metadata:
  evolvedFrom: "Session d85511e7: watermark detector deploy 2026-11-13 — FrozenInstanceError on every task with /readyz green; fixed in 5948334c; cap proven live as {resolution_cap:1280, frames_with_watermark:60}; image rebuilt from the previous image because the daemon has no registry egress."
  evolvedAt: "2026-11-13T15:17:53.312Z"
---

# Deploy a service with a new env-driven parameter and prove a real task

## Why this exists

A deploy of the watermark detector added a resolution cap read from the environment. Every health
check was green and every unit measurement passed — and **every real task failed instantly**, because
the parameter object is a frozen dataclass and the env default was assigned after construction:

```
dataclasses.FrozenInstanceError: cannot assign to field 'max_side'
```

The unit measurement had passed `max_side` explicitly as an argument, so it never entered the branch
that assigns it from the environment. `/readyz` answers "can I serve?"; it does not answer "can I do
the work?". Nothing but a real task exercises env → constructor → work.

## Procedure

1. **Know the constructor's mutability before wiring the env.** If the parameter type is
   `@dataclass(frozen=True)`, the value must arrive through the mapping/constructor, never by
   assignment afterwards:
   ```python
   # wrong for a frozen dataclass
   params = cls(**mapping); params.max_side = int(os.environ.get(WM_MAX_SIDE_ENV, 0))
   # right
   mapping["max_side"] = int(os.environ.get(WM_MAX_SIDE_ENV, 0)); params = cls(**mapping)
   ```
2. **Put the value in compose, never in a file inside the container.** A config file baked into the
   image, or written with `docker cp`, is reverted by the next `compose up`. Compose captures env at
   **create** time, so an env change needs `--force-recreate`, not `restart`.
3. **Verify the value reached the process, not the file:**
   ```bash
   docker inspect <container> --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -F WM_MAX_SIDE
   docker exec <container> grep -rF WM_MAX_SIDE /app | head   # expect: no config file carries it
   ```
4. **Keep the service default at 0 / off** so an omitted env reproduces the previous behaviour, and
   make the artifact's provenance state the value it actually used (`resolution_cap: 1280` in the
   task meta) — a cap nobody can see in the output is a cap nobody can audit.
5. **Exercise the real task path after the deploy, and quote the artifact, not the status code:**
   ```bash
   curl -sS -X POST "$SVC/v1/tasks" -d '{...}'      # or dispatch one through the orchestrator
   # then read the artifact meta the task wrote
   ```
   A task that completes and writes `{resolution_cap: 1280, frames_with_watermark: 60}` is proof;
   `200 OK` is not.
6. **Probe health during the task too.** If the service reports busy while working, assert that its
   readiness is `503 {status:"busy"}` and that the orchestrator classifies busy as **capacity**, not as
   an outage — otherwise a working service raises a false hold alarm.
7. **Have the rollback digest in hand before the recreate**, tagged per service:
   ```bash
   docker image tag autolabel/<svc>:<tag> autolabel/<svc>:rollback-<date>
   ```
8. **If the image cannot be built (no registry egress), say so instead of pretending.** Build from
   the previous image plus the tree's code, preserve deps, and record the constraint:
   ```bash
   docker build --network=host -f /tmp/Dockerfile.rebuild -t autolabel/<svc>:<new> .
   # FROM autolabel/<svc>:rollback-<date>   +   COPY <tree code>
   ```
   Verify the image really carries the new code (`docker run --rm <img> grep -c <marker> <path>`) so an
   unchanged digest cannot be mistaken for "deployed".

## The failure this prevents

Shipping a parameter that breaks every task while the service reports healthy; and the inverse
mistake — reading a green `/readyz` as evidence that a deploy works. Health proves availability.
Only a real task proves the work.
