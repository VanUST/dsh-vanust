---
name: "restore-a-stale-schema-catalog-gate"
description: "Restore a red schema-catalog gate safely: quote the red, regenerate the catalog from a fresh apply in a scratch DB (never the live DB), copy it back, prove stable hashes and that live matched the DDL."
metadata:
  evolvedFrom: "task-mwdgetm1-fd9p0z (2026-11-12): stale v3 catalog after a DDL delta, make db-verify exit 2 -> db-snapshot fresh apply -> two verifies exit 0 with schema_catalog_hash=3a42305b…; the DOCKER_HOST-from-.env trap produced \"service postgres is not running\" three times."
  evolvedAt: "2026-11-12T11:20:21.591Z"
---

# Restore a stale schema-catalog gate (regenerate, never snapshot the live DB)

Use when `make db-verify`-style gate is red after a DDL change and someone wants the expected
catalog refreshed. The rule that makes it safe: **regenerate from a fresh apply of the DDL into a
scratch database, never from the live database.** A snapshot of the live DB blesses whatever drift
exists and turns the gate into a rubber stamp.

## 1. Show the red first, and read the two hashes

```bash
cd <project root>            # the host that owns the live cluster
make db-verify > /tmp/db-verify-before.txt 2>&1; echo "exit=$?"
```

Read four numbers, not just the exit code:

- `ddl_sha256` vs `stored_sha256` — if they **differ**, the live database is behind the DDL
  (real drift: apply the DDL first, that is not this procedure).
- `expected_catalog_sha256` (your committed catalog file) vs `catalog_sha256` (the live database).
  If only these differ, the expectation is stale — the live DB matches the DDL and only the file
  lags.
- `schema_catalog_hash` is the composite the gate reports; record it to compare runs later.

Quote the `!! catalog drift below the table level` block verbatim into the task evidence: it names
the exact columns/constraints added since the snapshot, which is what makes the fix auditable.

## 2. Regenerate with the target that does the fresh apply

The right target creates a scratch database named `<db>_snapshot_<pid>`, applies the DDL there,
dumps the catalog from the scratch DB, and drops it in an EXIT trap. Confirm that shape before
running — grep the recipe:

```bash
sed -n "$(grep -n '^db-snapshot:' Makefile | cut -d: -f1),+12p" Makefile
```

If the recipe reads the catalog from the live database instead, **stop and report**: fixing it is a
Makefile change, not a local workaround.

```bash
make db-snapshot; echo "exit=$?"        # expect "wrote NNN catalog lines from the fresh apply"
md5sum db-ui/config/schema_v3.catalog.txt   # changed?
```

The `NOTICE: … already exists, skipping` lines during the apply are normal for idempotent DDL
(`CREATE TABLE IF NOT EXISTS` plus `ALTER … ADD COLUMN IF NOT EXISTS` in the same file).

## 3. Copy the regenerated file to the workspace, prove it is the same bytes

```bash
scp <host>:<tree>/<catalog> <workspace>/<catalog>
md5sum <workspace>/<catalog>                       # must equal the host copy's md5
```

Regenerate where the cluster lives and copy the result; do not hand-edit a single line.

## 4. Two verifies, same hash — and the equality that proves no drift

```bash
make db-verify > /tmp/v1.txt 2>&1; echo "exit=$?"
make db-verify > /tmp/v2.txt 2>&1; echo "exit=$?"
diff /tmp/v1.txt /tmp/v2.txt && echo "identical output"
make contract-lint; echo "exit=$?"
```

Two equal `schema_catalog_hash` values prove the expectation is stable. The sharper proof is that
the **pre-regeneration `catalog_sha256` (live) equals the post-regeneration
`expected_catalog_sha256` (fresh apply)**: that is what shows the live database matched the DDL all
along and only the stored expectation was stale. Say it in those words; a green run alone does not
distinguish "no drift" from "drift blessed by snapshotting".

## 5. Prove the scratch database is gone

```bash
# on the host, use the same daemon the make targets use
export DOCKER_HOST=$(sed -n 's/^DOCKER_HOST=//p' .env | tail -1)
docker exec <pg-container> psql -h 127.0.0.1 -p <port> -U <role> -d postgres -tAc \
  "select count(*) from pg_database where datname like '%snapshot%'"   # expect 0
```

Trap that costs three retries: the Makefile exports `DOCKER_HOST` from `.env`
(`DOCKER_HOST ?= $(shell sed -n 's/^DOCKER_HOST=//p' .env)`, then `export`). A bare
`docker compose …` or `docker exec …` in an ssh shell talks to the **system** daemon and reports
`service "postgres" is not running` / `no such container`, while `make status` shows a perfectly
healthy stack. Never conclude the stack is down from that message; source the daemon from `.env`.

Second trap: `--env-file` makes compose resolve relative paths **relative to the env file**, so
`--env-file data/config/compose.env -f docker-compose.yaml` can select a project with no containers.
Use the absolute env-file path and no `-f` flags, exactly as the recipes do.

## 6. Name the process failure

A DDL delta that landed without a re-snapshot makes the gate red for hours, and from then on **any
further change cannot be distinguished from the stale expectation** — the gate stops protecting
anything. Record: when the DDL changed, when the catalog was last written, and that the fix is a
re-snapshot in the same change that touches the DDL.

## Failure this prevents

- A catalog regenerated from the live DB: green forever, real drift invisible.
- A hand-edited catalog: unreviewable diff, no provenance.
- A false "the stack is down" from the wrong Docker daemon.
