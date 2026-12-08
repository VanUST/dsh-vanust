---
name: "relay-stale-rollback-floor-without-overwrite"
description: "Re-lay a docker rollback tag when rollback-<date> already exists from an earlier same-day floor and points at an older image: add a time-stamped tag instead of overwriting, and prove a one-row SQL backfill moved nothing else."
whenToUse: "An ops brief says \"tag the currently running image as the rollback floor\" (autolabel stand: ssh cnn, DOCKER_HOST=unix:///SSD/pkrv/autolabel/run/docker.sock) and the tag name is date-based, so a same-day floor may already exist."
metadata:
  evolvedFrom: "task-mwj8rrof-8kx9hv (CONFIG, 2026-11-16): db-ui rebuilt at 11:43Z while autolabel/db-ui:rollback-20261116 still pointed at the 10:50Z image; added rollback-20261116-1232 = running image 19ad1a56 instead of overwriting 5e41a789. Same run backfilled media_44fed6de8d_scene_0001 assigned->accepted with UPDATE 1 and an unchanged md5 fingerprint."
  evolvedAt: "2026-11-16T12:32:58.986Z"
---

## When this applies

A brief says: "tag the currently running image `rollback-<stamp>`, proving the tag points at the exact running image id", and `stamp` is a date (`date +%Y%m%d`). If the service was rebuilt after an earlier floor was laid the same day, the name collides with a *genuinely useful* older tag.

## Why you must not just retag

`docker tag X repo:rollback-20261116` when that tag exists silently re-points it. The previous image loses its **last** reference and becomes dangling — the next `docker image prune` deletes the real previous-good build. Quoting the collision and stopping is correct only when the existing tag already points at the running image; check that before deciding.

## Procedure

1. Work out the exact running image per service, from the container, not from a tag:
```bash
export DOCKER_HOST=unix:///SSD/pkrv/autolabel/run/docker.sock
docker inspect -f '{{.Config.Image}} {{.Image}}' autolabel-db-ui   # tag it was created from + image id
```
2. Inventory which tags actually reference that id — a container started from `repo` (untagged display) is protected only by the floating `:latest`, which the next build moves:
```bash
docker image ls --format '{{.Repository}}:{{.Tag}} {{.ID}}' | grep 19ad1a5664a0
```
3. Test the target tag with `> /dev/null 2>&1`, never `|| echo MISSING`: `docker image inspect -f '{{.Id}}' missing:tag` prints `[]` on stdout and exits non-zero, so an `||` fallback never fires and a missing tag looks like a stale one.
4. If the target tag exists **and points at a different image**: keep it (it is the older floor), and add an additive time-stamped tag — the repo already uses that shape for `predeploy-<date>-<HHMM>`:
```bash
STAMP=$(date -u +%Y%m%d-%H%M)          # stand clock is UTC; say so in the report
docker image inspect -f '{{.Id}}' "autolabel/db-ui:rollback-$STAMP" >/dev/null 2>&1 && { echo REFUSING; exit 3; }
docker tag "$(docker inspect -f '{{.Image}}' autolabel-db-ui)" "autolabel/db-ui:rollback-$STAMP"
```
Tag **by image id**, not by `:latest`, so the tag cannot drift between the check and the tag.
5. Prove both ways and say which name is non-standard:
```bash
docker image inspect -f '{{.Id}}' "autolabel/db-ui:rollback-$STAMP"
docker image inspect -f '{{.Id}}' "$(docker inspect -f '{{.Image}}' autolabel-db-ui)"
```
6. Audit every other service the same way (`for c in $(docker ps --format '{{.Names}}')`), because a parallel agent may already have laid the rest of the floor, and a service rebuilt afterwards is stale. Report stale ones you may not touch instead of tagging them.

## Proving a one-row SQL backfill moved nothing else

Psql into the data plane without compose. This daemon has **no `docker exec -T`** (use `-i`), and Postgres listens on the published port *inside* the container:

```bash
docker exec -i autolabel-postgres psql -h 127.0.0.1 -p 14003 -U autolabel -d autolabel_v3 -c "\d scene"
```

Fingerprint all rows, do the guarded write, then re-fingerprint with the one row substituted back — equal means nothing else moved:

```sql
-- before
SELECT md5(string_agg(scene_id||'='||state, ',' ORDER BY scene_id)) FROM scene;          -- b43bd738...
-- the ONE write, guarded so a re-run is a no-op and stays honest
UPDATE scene SET state='accepted' WHERE scene_id='...' AND state='assigned' RETURNING scene_id, state;  -- UPDATE 1
-- after, substituting only the target row
SELECT md5(string_agg(scene_id||'='||CASE WHEN scene_id='...' THEN 'assigned' ELSE state END, ',' ORDER BY scene_id)) FROM scene;  -- must equal the before hash
```
Also quote before/after: the state histogram, `count(*)` of the table, count of the append-only event table (a direct SQL backfill writes **no** event — that is the point), and the untouched archive DB's count. For "zero collateral" infrastructure, diff `docker inspect -f '{{.Name}}|{{.Config.Image}}|{{.Image}}|{{.State.Status}}'` over `docker ps -q` before and after; ignore foreign `qa-*` containers that other agents churn.

## Failure it prevents

An overwritten `rollback-<date>` leaves the pre-rebuild image with one floating tag and no floor, so the very deploy the chore protects against destroys the only rollback target; and an unguarded backfill UPDATE has no evidence that it touched a single row.
