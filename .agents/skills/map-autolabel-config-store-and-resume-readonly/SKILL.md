---
name: "map-autolabel-config-store-and-resume-readonly"
description: "Read-only: map what the autolabel debug-ui Configuration window writes, what the orchestrator actually reads at boot, and what resumes after make down/up - before designing a change."
metadata:
  evolvedFrom: "task-mwkk4k8m-78nz1q (CONTEXT map of the autolabel configuration/resume path, 2026-11-17): root-owned data/config, env_file vs interpolation carrier, deferred media list, restart_recovery + local monitor re-arm, and the absent up-reset/down-reset."
  evolvedAt: "2026-11-17T10:44:15.556Z"
---

# Map the autolabel configuration store and resume path (read-only)

Use when asked what the Configuration window stores, whether it survives
`make down`/`make up`, what the orchestrator resumes, or whether a reset target
exists. Never needed for a code change to one route.

## 1. Do not try to read the store as the host user
`$DATA_ROOT/config` holds the window's five documents, but the orchestrator runs
as root and `mkstemp` writes them `0600`:

```bash
ls -la data/config/            # runtime.yaml root:600, setup.json root:644
cat data/config/runtime.yaml   # Permission denied
```

Derive the write format from `orchestrator/src/settings.py:apply`,
`orchestrator/src/media_sources.py:record`, `orchestrator/src/edge/debug.py`
(`/config/dataset-source`), `orchestrator/src/setup_state.py:confirm`. Reading the
file is NOT how you learn the shape - `--dry-run`/tests are.

## 2. Separate the two carriers, because they answer different questions
- `env_file: .env` (per service in `docker-compose.yaml`) injects keys the
  compose file never interpolates, e.g. the orchestrator's `MEDIA_SOURCE_MODE`,
  `MEDIA_SOURCE_DIR`, `MEDIA_SOURCE_DIRS`.
- `environment: ${KEY:-}` entries are interpolation. They resolve from
  `--env-file data/config/compose.env` when that carrier exists
  (`Makefile: COMPOSE = ... --env-file ...`), otherwise from `.env`.

So "which value won" = look for the key in `environment:` first; if it is absent
there, the winner is `.env` and the overlay cannot touch it.

## 3. The overlay is not the config
`orchestrator/src/config.py` builds the media block from `os.getenv(...)` only
(`MEDIA_SOURCE_MODE`, `MEDIA_SOURCE_DIRS`, `MEDIA_DATASET_ROOTS`,
`MEDIA_FOLDERS_FILE`, `MEDIA_PATH_MAPPINGS`). The window's `runtime.yaml` reaches
the process for `GUARD_*` (`_apply_guard_overlay`) and for `task`/`run` keys read
per dispatch (`settings.flag`, `settings.task_params`); a `static` key is recorded
as drift and never applied. Check the registry class in
`orchestrator/config/settings.yaml` before claiming a window control works.

## 4. Trace the host sync before believing a window save took effect
In the container the media list is `deferred`: `media_sources.record` writes
`media_sources.pending.json`, and only the host run
`python3 scripts/sync_media_sources.py` turns it into `media_sources.txt` + `.env`
+ `docker-compose.override.yml`. `make up` runs it (`media-sources` prerequisite).
A dataset list is the same: `dataset_source.json` -> `.env` `MEDIA_*` family.
Absent `dataset_source.json`, the sync CLEARS that family from `.env` - so an
env-only folder list is erased by the next `make up`.

## 5. Resume lives in two places, and neither is the window
`orchestrator/src/main.py` calls `_recover_tasks_after_restart` after loading the
SQLite task store from `$DATA_ROOT/cache/state/orchestrator.db` (bind-mounted), and
then `_start_local_ingest`, which retires any surviving local monitor and
re-arms a NEW one from the CURRENT env. Operator pause is restored from
`cache/state/pipeline_pause.json`. Quote those three, not the docs.

## 6. Verify a claimed reset target exists before designing around it
```bash
grep -rn "up-reset\|down-reset" Makefile orchestrator/   # exit 1 = absent
grep -n "^[a-z0-9_-]*reset[a-z0-9_-]*:" Makefile
```
`config-reset` touches only `MANAGED_KEYS` in the host `.env`
(`orchestrator/scripts/configure.py`), and `clean`/`clean-data` wipe `$DATA_ROOT`
while KEEPING `cache/state` - configuration gone, task history kept. No route
unconfirms.

## Traps that cost a retry
- A repo-wide `grep -rn .` or `find` on this tree exceeds the 60 s bash timeout;
  always scope to `orchestrator/`, `scripts/`, `debug_ui/`.
- `Makefile` and `docker-compose.yaml` are edited by other agents while you read:
  re-grep the line number immediately before quoting, and name the target/service
  beside the number.
- `.env` is gitignored and hand-editable; `media_sources.txt` is tracked. Two
  files, one list - say which one the claim is about.
