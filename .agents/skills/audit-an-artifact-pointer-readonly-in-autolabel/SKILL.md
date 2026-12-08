---
name: "audit-an-artifact-pointer-readonly-in-autolabel"
description: "Read-only audit of a manifest/DB pointer to an artifact file in the autolabel corpus: verify it from the container's view, not the host's, and separate \"a deleter fired\" from \"the root moved\"."
metadata:
  evolvedFrom: "task-mwkm8ymg-monvpx (why a recorded cut can be unreadable): host-side enumeration falsely reported CUT_NOT_FOUND for both fixtures before the container view showed one resolving; and the cache-slot reaper was excluded only after checking that its artifacts key is the media id, not the task id."
  evolvedAt: "2026-11-17T11:39:27.877Z"
---

# Audit an artifact pointer read-only (autolabel corpus)

Use when asked whether a recorded pointer (e.g. the media manifest's `cut` field)
resolves, how many rows are broken, or who deleted the bytes.

## 1. Resolve the pointer from the CONTAINER's view, never the host's
Pointers store absolute container paths (`/data/cache/artifacts/<task_id>/stitcher/scenes.json`,
written by `os.path.realpath`). From the host every one of them reads as missing:

```bash
# FALSE NEGATIVE - do not report this as a finding
python3 -B -c "import json;print(json.load(open('.dev-data/cache/manifests/dev_cut_only.json'))['cut']['path'])"
# -> /data/cache/artifacts/t_dev/stitcher/scenes.json   (does not exist on the host)
```

Map the root first and enumerate from inside, or `docker exec <db-ui> ls`:

```bash
docker exec autolabel-dev-db-ui sh -c 'ls -l /data/cache/artifacts/t_dev/stitcher/'
```

`read_cut_document` additionally refuses a path outside `V3_CACHE_ROOT`
(`db-ui/api/v3_preprocessing.py`) - so `CUT_PATH_OUTSIDE_CACHE` on a host-side
check usually means "you checked the wrong namespace", not "the corpus is damaged".

## 2. Before naming a deleter, check the KEY of the directory
Two trees look alike and only one is the pointer's:
- `cache/artifacts/<task_id>/...` - task-keyed, written by the services.
- `cache/artifacts/<media_id>` - what `local_ingest/core/cache_limit.py:_slot_paths`
  deletes (`_owned_entries(artifacts_dir, media_id)`).

A task-keyed artifact is therefore NOT touched by the cache-slot reaper. Quote the
key before blaming retention.

## 3. Enumerate the deleters by their window, and check `enabled`
```bash
grep -n "task_artifacts_days\|media_orphan_days\|enabled: true\|auto_reclaim\|reclaim_dry_run" \
  orchestrator/config/orchestrator.yaml
grep -n "rmtree\|remove_path" orchestrator/src/archival.py scripts/clean_tiers.sh
```
A tier that deletes `cache/artifacts` while PRESERVING `cache/manifests`
(`scripts/clean_tiers.sh`, the cache tier) is the one-command producer of every
"pointer without bytes" row. The disk-reclaim sweeper is off by default
(`auto_reclaim: false`, `reclaim_dry_run: true`) - do not call it the mechanism
without checking.

## 4. Count honestly, and separate fixtures from the corpus
Fixtures are named `dev_*`/`syn_*`; say so and exclude them. Read the real corpus
tree (`data/cache/manifests`) and the DB (`docker exec <pg> psql -U autolabel -d autolabel_v3 -p <port>`),
and state the measurement's timestamp - a stand count you did not take yourself is
a citation, not a measurement.
