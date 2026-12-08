---
name: "start-the-stand-with-make-targets-only"
description: "Bring the autolabel stand up after a stop using only repository make targets: make status -> make up -> make status -> make verify-deployed, and the traps (best-effort builds, broken doctor, SIGPIPE 141, foreign qa containers)."
whenToUse: "When the autolabel stand on 10.1.94.200 is stopped or needs restarting before testing, and server work must go through make targets."
metadata:
  evolvedFrom: "Session 2026-11-11 (autolabel_pipeline redesign), task task-mwc59gsu-8snyv1: stopped stand -> 17/17 healthy with `make up` exit 0, verify-deployed exit 0, db-ui 302/200/200; make doctor exit 2 with missing typer; make status | head -> 141."
  evolvedAt: "2026-11-11T13:24:56.135Z"
---

# Bringing the autolabel stand up with make targets only

The owner's rule for this workspace: every action on the stand goes through a repository
Makefile target. No improvised `docker compose`, `docker run` or `docker ps` choreography.
This is the sequence that worked, with the traps that produced false conclusions.

## Sequence

```bash
ssh pkrv@10.1.94.200
cd /SSD/pkrv/autolabel            # repo root on the stand; .env sets DOCKER_HOST to the dedicated daemon
make status                       # BEFORE: an empty container table with exit 0 means everything is stopped
make up                           # exit 0; chains media-sources -> configure-stack -> up-bootstrap -> up-gate -> up-prepare -> up-rest
make status > /tmp/status.txt; echo $?     # AFTER: expect 17 rows, 17 healthy
make verify-deployed              # exit 0 = every service image is at least as new as the source it copies
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:14080/readyz   # 200
```

Timing to expect: about 2 minutes to "all started", about 6 minutes to "all healthy"
(the detector is the slowest). db-ui is published on 14080, debug-ui on 14081.

## Traps that cost a wrong conclusion

1. **`make up` is best-effort on builds.** A registry outage prints
   `WARNING: an image failed to build (registry outage?)` and then starts the **existing**
   image. The run still exits 0. Therefore the gate for "is the running code current" is
   `make verify-deployed`, never the absence of a warning. Check which image actually failed
   and say so in any report.

2. **`make doctor` is broken on this host** (host python has no `typer`):
   `ModuleNotFoundError: No module named 'typer'` at `orchestrator/cli/app.py:19`, exit 2,
   `Makefile:1795`. Do not treat it as a preflight and do not "fix" it by installing into the
   host python as part of a deploy. Use `make status` + `make verify-deployed` and report the
   breakage as a finding.

3. **`make status | head` returns 141** (SIGPIPE) and reads as a failure. Redirect to a file
   and quote `echo $?` when you need an exit code as evidence.

4. **Foreign compose projects can live on the same daemon.** `autolabel-qa-*` restart-looped
   with 3071 restarts next to the stack. Leave them alone, record the state read-only, and
   name their owner as the party to fix it.

5. **A named-but-unrebuilt image is not proof of staleness** (vllm here): `verify-deployed`
   decides, not the build list.

## What this is for

Every later test session (UX acceptance runs, live latency gates, assist measurements) starts
here. Record the before/after `make status` and the `verify-deployed` line as evidence — an
"it's up" claim without those two lines is not evidence.
