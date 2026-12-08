---
name: "db-ui-tests-silently-skip-without-postgres-env"
description: "When db-ui tests report green suspiciously fast on the dev host: set POSTGRES_TEST_HOST/PORT/USER/PASSWORD or every DB test silently skips, then run targeted files instead of the 40-minute full suite."
metadata:
  evolvedFrom: "Task TASK-023 (queue gate + media ordering), BACKEND pass 2026-11-19: `db-ui/tests/_scratch_db.py` looks for the stand container name, dev needs POSTGRES_TEST_HOST=<autolabel-dev-postgres IP> POSTGRES_TEST_PORT=14003 POSTGRES_TEST_USER=autolabel POSTGRES_TEST_PASSWORD=autolabel_dev; the child reported the silent skip and the >40 min full run."
  evolvedAt: "2026-11-19T10:43:49.534Z"
---

# Prove db-ui tests really ran on dev Postgres

## The trap

`db-ui/tests/_scratch_db.py` looks for a Postgres container named `autolabel-postgres` — the
**stand's** name. On a dev host the container is `autolabel-dev-postgres` (host port `14003`), so the
container lookup fails and every DB-backed test **silently skips**. A run then reports green with a
handful of passed tests and no failures: a false green, not a result.

## Procedure

1. Get the dev Postgres container IP (tests connect from the host, not through compose DNS):

```bash
docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' autolabel-dev-postgres
```

2. Run the suite with the four variables. Without all four it skips again — an empty password or a
   missing user is the same silent skip:

```bash
POSTGRES_TEST_HOST=<ip from step 1> \
POSTGRES_TEST_PORT=14003 \
POSTGRES_TEST_USER=autolabel \
POSTGRES_TEST_PASSWORD=autolabel_dev \
python3 -m pytest db-ui/tests/<target>.py -x -q
```

3. Read the skip count, not just the exit code: `skipped=0` is the proof the DB was reached.
   `N passed, N skipped` means step 2 did not take effect.

4. Do **not** run the whole `db-ui/tests` on dev as the acceptance gate: it takes more than 40
   minutes. Run the files the change touches, and quote those counts. The full suite belongs to the
   stand run.

## Failure it prevents

Sending a report that says "65 passed" while 40 DB tests never executed, and leaving a real
regression for the stand or for the next pass to find. It also separates a genuine red from a
pre-existing one: compare against the same targeted set on HEAD before blaming the change.
