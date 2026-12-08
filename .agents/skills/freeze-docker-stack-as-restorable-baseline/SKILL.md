---
name: "freeze-docker-stack-as-restorable-baseline"
description: Freeze a running or stopped compose stack as a restorable baseline: annotated tags plus a delta bundle, per-DB pg_dump, a restore rehearsal and a manifest, without restarting or pruning.
metadata:
  evolvedFrom: "task-mwc4gxtc-yc2ntl (legacy baseline freeze, 2026-11-11): tags/bundle/restore rehearsal of autolabel on the A100 stand; the psql -d wrapper trap produced a false \"34 vs 38 tables\" mismatch on the first rehearsal."
  evolvedAt: "2026-11-11T13:04:03.535Z"
---

# Freeze a docker stack as a restorable baseline

Use when the brief says "take a restorable snapshot before redesign: tags, images, DB dumps,
inventory, runbook", and the archive must stay under a size cap with no service restart.

## 0. Establish the state you are freezing

```bash
ssh user@host 'uptime; systemctl list-units --state=running | grep -i docker; \
  export DOCKER_HOST=unix:///path/to/dedicated/docker.sock; \
  docker ps -a --format "{{.Names}}\t{{.Image}}\t{{.Status}}"'
```

If every compose container is `Exited` with one `Exited (137)`, someone stopped the stack
(137 = SIGKILL from `docker stop` timeout). That is good for a freeze: the data is quiescent.
Record the stop timestamp from `docker logs <db>` ("received fast shutdown request") — it bounds
when data was last written. Do **not** start the app services; starting the database container
alone, and stopping it again afterwards, is the smallest way to dump a stopped stack.

## 1. Git tags + a bundle that fits the budget

```bash
cd /path/to/repo
git tag -a legacy-freeze-YYYYMMDD -m "<branch@sha, what and why>" main
git tag -a legacy-freeze-<branch>-YYYYMMDD -m "..." arch/dbui-v2
git for-each-ref 'refs/tags/legacy-freeze*' \
  --format='%(refname) %(objecttype) %(objectname) -> %(*objectname)'
```

A full `git bundle create <file> <tag1> <tag2>` can be unusable: if the repo tracks large binaries,
pack-objects re-deltifies gigabytes and can sit for minutes at 6 GB RSS. Measure first:

```bash
git ls-tree -r -l <tag> | awk '{s+=$4} END {print s/1048576" MB in "NR" files"}'
```

If that is gigabytes, ship a **delta bundle** instead — both tips plus the new commits, with the
shared ancestry named as a prerequisite:

```bash
git bundle create out.bundle <tag-a> <tag-b> ^<tag-a>^      # prerequisites = tag-a's parent
git bundle verify out.bundle                                # "... is okay", exit 0
git bundle list-heads out.bundle                            # both tag objects present
```

Prove restore, not just verify:

```bash
git clone --reference /path/to/repo out.bundle /tmp/git-restore-check
git -C /tmp/git-restore-check rev-parse '<tag>^{tree}'      # must equal the source repo tree
```

The `--reference` supplies the prerequisite objects; without it a clone of a delta bundle fails.
State the tradeoff in the runbook: full history stays in the origin repo.

## 2. Dump every non-template database

```bash
export DOCKER_HOST=unix:///path/to/dedicated/docker.sock
docker start <db-container>; sleep 8
docker inspect <db-container> --format '{{range .Config.Env}}{{println .}}{{end}}' | grep POSTGRES_
docker exec <db-container> psql -U <role> -p <port> -Atc \
  "select datname||' '||pg_size_pretty(pg_database_size(datname)) from pg_database"
```

Traps: the image may listen on a **non-default port** (`-c port=14003`) and the superuser is the
compose `POSTGRES_USER`, not `postgres` ("role postgres does not exist"). Dump inside the container
and redirect on the host:

```bash
for db in <db1> <db2>; do
  docker exec <db-container> pg_dump -U <role> -p <port> -Fc -d "$db" > $B/$db.dump
done
cd $B && sha256sum *.dump | tee SHA256SUMS
```

## 3. Rehearse the restore into a scratch DB — with the `-d` trap closed

```bash
q() { docker exec <db-container> psql -U <role> -p <port> -d "$1" -Atc "$2"; }   # -d INSIDE the function
docker exec <db-container> createdb -U <role> -p <port> -O <owner> -T template0 $S
docker exec -i <db-container> pg_restore -U <role> -p <port> -d $S --exit-on-error < $B/db.dump
q $S "select count(*) from information_schema.tables where table_schema='public' and table_type='BASE TABLE'"
diff <(q <source> "select table_name from information_schema.tables where table_schema='public' order by 1") \
     <(q $S       "select table_name from information_schema.tables where table_schema='public' order by 1")
```

The trap that costs a wrong result: a helper like `q() { docker exec ... psql -Atc "$1"; }` silently
**ignores extra arguments**, so `q "select ..." -d scratch` counts the container's default database
(`POSTGRES_DB`) instead. The symptom is a believable near-miss ("34 tables vs 38", "relation does not
exist") that looks like a broken dump. Put `-d` inside the function, print the DB name in every
evidence line, and compare **table-name sets**, not just counts (`information_schema.tables` counts
views too — say `table_type='BASE TABLE'` if that is what you mean). Use `-T template0` for a truly
empty target. Drop the scratch DB and list `pg_database` afterwards to prove nothing was left.

## 4. Inventory without copying bytes

Model weights, blobs and media stay where they are; record counts, sizes and hashes.

```bash
# logical bytes as root without touching the service: throwaway read-only container
docker run --rm --network=none -v /host/data:/data:ro alpine:3.20 sh -c '
  for t in objects cache pending final; do
    n=$(find /data/$t -type f 2>/dev/null | wc -l)
    b=$(find /data/$t -type f 2>/dev/null | xargs -r stat -c "%s" | awk "{s+=\$1} END {print s+0}")
    echo "$t files=$n bytes=$b"
  done'
```

Trap: busybox `find` has no `-printf`, so `-printf '%s\n'` silently yields 0 bytes — use
`xargs -r stat -c %s`. Plain-user `du`/`find` also undercount root-owned subdirectories; the
container route is the honest number, and you should say which one you used.

```bash
# image identity: locally built images have empty RepoDigests, so the id IS the identity
docker ps -a --filter "label=com.docker.compose.project=<p>" --format '{{.Names}}' |
  while read c; do docker inspect $c --format '{{.Config.Image}} {{.Image}}'; done
docker inspect <all containers> > containers-inspect.json
```

Save the source tree as a tarball with explicit excludes (`data`, volumes, logs, model weights,
`.git`, caches), then **prove it extracts** into /tmp and time it — that number goes in the runbook.

## 5. Put the host back the way you found it

```bash
docker stop <db-container>          # the only container you started
docker ps -a --format "{{.Names}}\t{{.Status}}"   # every compose service Exited again
df -h <disk>                        # before/after in the manifest
```

Leave sibling QA containers alone; they belong to other work and may be up.

## 6. Deliver manifest + runbook

Manifest (JSON): tags → commits → trees, bundle path/sha256/verify/restore check, tarball path +
sha256 + extract time, container → image ref → image id → created → bytes, one entry per dump with
sha256/size/owner/table count/rehearsal row counts, blob and tier inventories, size budget with df
before/after, and a `secrets_policy` block naming paths only. No password values, ever.
Runbook (MD): copy-pasteable restore per layer, a rollback table with a **measured** time budget,
guardrails (never prune volumes/images), and a "known limits" section that states whether the stack
was up, whether anything was verified over HTTP, and which bytes are not in the archive.

## Failure this prevents

- A 4.5 GB "bundle" that breaks the size cap, or a delta bundle nobody can clone because the
  prerequisite was not documented.
- A rehearsal that passes against the wrong database and reports a phantom dump mismatch.
- An archive that claims restore-ability without ever restoring, or a freeze that quietly restarted
  services it was told not to touch.
