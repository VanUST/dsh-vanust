---
name: "audit-stopped-docker-stack-postgres-readonly"
description: "Forensic, read-only audit of a dockerized Postgres data plane when the app stack is stopped or its port is unpublished: reach the DB via docker exec psql, and refuse \"missing table/dangling FK\" claims until the database and the join are verified."
whenToUse: "An audit brief grants read-only psql access to a live stand, but curl/HTTP is refused, the service ports are unpublished, or the stack is mid-restart; you still need real row counts, EXPLAIN ANALYZE timings and schema facts without starting anything."
metadata:
  evolvedFrom: "Task task-mwc4h4n4-ci9u38 (AUDIT, 2026-11-11): live stack stopped, 14080 refused; used docker exec psql -p 14003 read-only for all counts/EXPLAIN; caught two draft errors (legacy artifact table \"missing\" because the query ran against autolabel_v2; \"dangling\" scene_final FK because the SELECT omitted artifact_id) before shipping reports/redesign/AUDIT_DATA_PLANE.md."
  evolvedAt: "2026-11-11T13:02:19.064Z"
---

# Read-only forensic audit of a stopped dockerized Postgres stack

Use when the brief says "read-only psql against the live stand" but the web port refuses
connections and/or the services are stopped. You can still get every DB fact without a restart.

## 1. Establish what is actually running — before concluding anything

```bash
ssh user@host 'export DOCKER_HOST=unix:///path/to/dedicated/docker.sock; \
  docker ps -a --format "{{.Names}}\t{{.Image}}\t{{.Status}}"; \
  ss -ltn | grep -E ":<app_port>|:<db_port>"'
```

- `Exited (0)` for every service + `Exited (137)` for one ⇒ someone stopped the stack (137 = SIGKILL,
  often OOM); record the timestamps, they bound when the data was last written.
- A port that is **not** in `ss -ltn` means the compose network has no host publish for it, not that
  the DB is absent. Do not infer "DB unreachable" from a refused host connection.
- If the postgres container alone is `Up (healthy)`, **use it read-only**; do not start anything else
  (starting a service is normally out of scope for an audit).

## 2. Reach the DB through the container, forcing read-only

```bash
ssh user@host 'export DOCKER_HOST=unix://.../docker.sock; \
  docker exec autolabel-postgres psql -p 14003 -U autolabel -d postgres -Atc "\l"'
```

Traps that cost a retry:
- The image's postgres listens on a **non-default port** here (`-c port=14003`); plain
  `psql`/`docker exec ... psql` fails with `socket ".s.PGSQL.5432" ... No such file`.
- `psql -f -` reads a script from stdin: `ssh host 'docker exec -i PG psql ... -f -' < /tmp/x.sql`.
  `-c` cannot interpolate `%s`; write the SQL file, don't inline parameter placeholders.
- Put `SET default_transaction_read_only = on;` at the top of every script, and never rely on the
  role's grants alone.
- List DBs first (`pg_database` + `pg_database_size`): the "canonical" DB may be tiny while the
  legacy DB is the real corpus.

## 3. Verify the database before claiming a table is missing (the trap that nearly shipped)

A `SELECT ... FROM artifact` sent with `-d autolabel_v2` returned
`ERROR: relation "artifact" does not exist`. The table **did** exist in `autolabel` (7 118 rows).
Always run the existence probe against the same `-d` you will cite:

```sql
SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY 1;
```

and print the `-d` in the evidence line of the report. A "missing table ⇒ silent failing writer"
finding is one wrong `-d` away from being false.

## 4. Resolve a "dangling" foreign key with a join before calling it an integrity hole

`scene_final.final_artifact_id = 'qa_tracks'` with no `qa_tracks` in the artifact list looked like a
missing FK. It was not: the artifact id is arbitrary text, and the row existed — the earlier SELECT
did not project `artifact_id`, so the id simply never appeared in the output.

```sql
SELECT f.*, a.artifact_id AS matched
FROM scene_final f LEFT JOIN artifact_version a ON a.artifact_id = f.final_artifact_id;
SELECT conname, convalidated, pg_get_constraintdef(oid)
FROM pg_constraint WHERE conrelid = 'scene_final'::regclass;
```

If `convalidated = t` and the row resolves, the defect is a **contract** hole (which artifact may be
final), not a referential one. Say the smaller, true thing.

## 5. Get real timings without HTTP

When endpoint latency is unmeasurable, quote DB-side numbers and label them as such:

```sql
EXPLAIN (ANALYZE, BUFFERS, TIMING) <the exact statement from the code, with its LIMIT/OFFSET>;
```

Copy the SQL string from the source (`ORDER BY ... LIMIT %s OFFSET %s`) and substitute literals.
Report `Execution Time` plus the plan node that will not scale: `Seq Scan` + `Sort` on the
table-scanning ORDER BY means a missing index on the sort key, and a `Filter` full of `NOT ILIKE`
patterns means the classification belongs in a column, not the WHERE clause.

## 6. Report honestly

- Name the blocker (port refused, stack exited) with the command, its output and the exit code.
- Separate measured facts (row counts, EXPLAIN, du/find) from code-traced claims (file:line).
- List what was not verified and why, and keep it to one line each so the orchestrator can order
  the follow-up.
