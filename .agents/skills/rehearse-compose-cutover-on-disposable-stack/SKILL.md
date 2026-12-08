---
name: "rehearse-compose-cutover-on-disposable-stack"
description: "Rehearse a service cutover/rollback (v2 image + data DB + objects volume, legacy auth DB kept) on a disposable compose project with a pinned legacy image, proving the profile diff, real login, BFF/editor endpoints and unchanged legacy data."
whenToUse: "Before a live cutover that changes a service image tag, splits auth (legacy DB) from data (v2 DB) and adds one volume in the same compose project; or when asked to prepare/rehearse a rollback."
metadata:
  evolvedFrom: "task-mw9hoeyq-jhg15u T4c auth-safe db-ui v2 profile + rehearsal (branch arch/dbui-v2 commit 61c7debb), reports/dbui-v2/rehearsal-20261109-195113"
  evolvedAt: "2026-11-09T16:52:00.528Z"
---

# Rehearse a compose cutover/rollback on a disposable stack

Use when a service must switch image + database + one new volume in the SAME compose
project and ports, and the live cutover is not allowed yet. This produces a
reproducible PASS report without touching the live stack or legacy data.

## 1. Deliver the switch as a tiny override profile, never a base-compose edit

Create `deploy/docker-compose.<svc>-v2.yml` containing only the intended deltas (e.g.
image, database env, one volume). Prove it mechanically: resolve
`docker compose -f base --env-file env config --format json` twice (without and with
the profile) and assert changed service keys are a subset of {image, environment,
volumes}; the environment diff is exactly the target keys; the mount list is base +
exactly one new target; ports and every other service are byte-identical. Record that
`git diff -- docker-compose.yaml` is 0 lines.

## 2. Auth-safe split when the new schema has no auth tables

A v2 data plane usually has no password/user tables. Keep the LEGACY auth database
name (e.g. WEB_APP_DB_NAME=web_app_db) and add a second data DB via new env
(V2_DB_NAME, V2_STORE_ROOT). In the profile diff that means: image + the two NEW env
vars + the store mount; the auth DB name must be unchanged. Rehearsal must prove a REAL
login against the auth DB, the BFF session/read endpoints, the new editor page, and
that the auth DB row counts are unchanged by those requests and by rollback.

## 3. Trap: apply the new schema AS THE RUNTIME ROLE

If the schema is applied by the superuser (POSTGRES_USER=autolabel) into a DB owned by
the app role, the tables are superuser-owned and the app gets
"permission denied for table scene" (503 from the BFF) on first read. Apply the schema
as the app role by rebinding env inside the one-off container (no secret on the CLI):

    docker compose ... run --rm --no-deps --entrypoint sh <svc> -c \
      'POSTGRES_USER="$WEB_APP_DB_USER" POSTGRES_PASSWORD="$WEB_APP_DB_PASSWORD" \
       WEB_APP_DB_NAME=<v2db> python3 -m infra.schema_v2 apply'

Why the rebind: the app's WEB_APP_DB_NAME now names the AUTH database, so the schema
tool that defaults its target from WEB_APP_DB_NAME needs the override.

## 4. Generate a disposable isolation overlay (never commit it)

Write a temp overlay namespacing containers + volume and replacing env_file:

    services:
      postgres:
        container_name: <proj>-postgres
        volumes: !override
          - rehearsal-pgdata:/var/lib/postgresql/data
        ports: !reset []
      <svc>:
        container_name: <proj>-svc
        env_file: !override
          - /tmp/<proj>/runtime.env
    volumes:
      rehearsal-pgdata:
        name: <proj>-pgdata

Invoke with a fixed project name and `--env-file` pointing at the generated env, so
the repository `.env`, real data root and other containers are never inputs. Guards:
DOCKER_HOST must be a local unix socket; project containers/volume must not exist; the
cutover host port must be free; cached base image must exist.

## 5. Trap: a cached `:latest` is not a faithful legacy image

Build the rollback image from the pinned legacy commit, not the cached tag (a stale
cache once failed on a fresh DB because its schema.sql was old):

    mkdir -p "$CTX/db-ui"
    git archive <legacy-sha> db-ui | tar -x -C "$CTX"
    DOCKER_BUILDKIT=0 docker build -f "$CTX/db-ui/Dockerfile.offline" \
      --build-arg DB_UI_BASE=<cached-base> -t <repo>/<svc>:legacy-rehearsal "$CTX"

## 6. Sequence that proves the cutover

1. Profile diff proof (above).
2. Build v2 image and the pinned legacy image.
3. `compose up -d --wait postgres`; create the fresh data DB owned by the app role.
   Postgres in the container may listen on a non-default port: every `psql` needs
   `-p <port>`.
4. Apply the new schema twice from empty + verify/invariants AS THE APP ROLE.
5. Seed one fixture row in the new DB so the read endpoint is non-empty.
6. New-object round-trip through the profile mount. Files may be mkstemp 0600 root:
   verify host bytes through a read-only bind as root, not a host read.
7. `compose up -d --wait <svc>`; assert the container env carries auth DB + new DB +
   store; probe auth-gated endpoints with a real login: session 200, read 200 with the
   seeded row, editor page 200, anonymous 401/302; then assert the AUTH DB row counts
   are unchanged.
8. Rollback: stop v2, start the pinned legacy image `--force-recreate --wait`; real
   login again, legacy page 200, v2 route 404, new DB kept.
9. Legacy guard: sha256 manifest of the repo data tree; inventory of every
   non-rehearsal container (id + config image + State.StartedAt via `docker inspect`,
   NOT `docker ps --format`, which lacks .Id/.StartedAt on Docker 29); legacy image id
   and auth DB counts identical before/after.

## 7. Cleanup trap

Do NOT put `volumes: !override` at the top level of the overlay: it drops base volume
declarations other services reference and compose config fails "refers to undefined
volume". Instead `down` WITHOUT `-v` and remove only your exact named volume. The
stack's bind dirs are root-owned: empty the /tmp tree through a throwaway root
container before `shutil.rmtree`.

## 8. Report

Write `reports/<svc>/rehearsal-<stamp>/report.{json,md}` with each phase (PASS/FAIL,
seconds, detail), profile diff, schema sha/tables, fixture, object sha, auth/session/
read/editor facts, rollback seconds vs budget, and legacy/auth guards. Exit non-zero on
any failed phase; always write the report.
