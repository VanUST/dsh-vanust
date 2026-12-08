---
name: "diagnose-scene-claim-refusal-on-dev-stack"
description: "A dev workbench refuses every write with «сцена не взята в работу»: the claim route is 500ing (scene_claim.expires_at still NOT NULL in a dev DB behind the DDL) - fix the database, then prove claim/write/finish and restore the fixture."
metadata:
  evolvedFrom: "task-mwf2n0wo-okpk2g (The claim gate): POST /api/v3/scenes/dev_scene_0000/claim 500 NotNullViolation on scene_claim.expires_at; after applying db-ui/config/schema_v3.sql to the dev DB: claim 201, boxes write 201 (correction 9), media finish 201 released_claims=1, release 200; fixture restored to queued/unclaimed."
  evolvedAt: "2026-11-13T14:31:39.222Z"
---

# A dev workbench says «сцена не взята в работу» and every write 409s

## Read this before touching the guard

The message is a CLIENT copy, not a server verdict. `db-ui/web/static/workbench_v3_data.js`
(`claim.describeRefusal`) maps `SCENE_CLAIMED`, `CLAIM_TOKEN_REQUIRED`, `CLAIM_SUPERSEDED`,
`SCENE_NOT_CLAIMABLE` and falls through to `сцена не взята в работу — только чтение` for anything
else - and that includes `CLAIM_REQUIRED`, the code you get when NO live claim exists. So the
message says "nobody holds the scene", and the question is why the page's claim-on-open never
created one.

## The two-layer diagnosis (do it in this order)

1. Call the claim route yourself and look at the HTTP status, not at the UI. On the dev container
   (`autolabel-dev-db-ui` on 127.0.0.1:14084) the session + CSRF dance is in
   `prove-db-ui-change-on-local-dev-container`:

       curl -s -b /tmp/cj.txt -X POST -H 'Content-Type: application/json' \
            -H "X-CSRF-Token: $TOK" -d '{}' \
            http://127.0.0.1:14084/api/v3/scenes/<scene>/claim -w 'status=%{http_code}\n'

   `409 SCENE_NOT_CLAIMABLE` = the scene state (`SELECT state FROM scene`); `500` = read step 2.
2. On a 500 read the container log, not the code:

       docker logs --tail 60 autolabel-dev-db-ui 2>&1 | grep -B2 -A6 "NotNullViolation\|Traceback"

   Seen in this repo (2026-11-13):
   `psycopg2.errors.NotNullViolation: null value in column "expires_at" of relation "scene_claim"
   violates not-null constraint`.
   The claim route is CORRECT: the release-only ruling removed the lease, so it inserts
   `(scene_id, reviewer, token)` and writes no expiry (`v3_claim.py`, "NO EXPIRY IS WRITTEN"). The
   dev DATABASE was created under the old lease (`expires_at NOT NULL`) and never migrated.

## Fix the database, never the guard

Apply the product's own DDL to the dev DB - it is idempotent and carries the additive ALTERs
(`ALTER TABLE scene_claim ALTER COLUMN expires_at DROP NOT NULL`, the `release_reason` CHECK gaining
`'finished'`, `DROP INDEX idx_scene_claim_expiry`):

    docker exec autolabel-dev-postgres bash -lc 'pg_dump -h 127.0.0.1 -p 14003 -U autolabel \
        -d autolabel_v3 --no-owner --no-privileges' > /tmp/dev_v3_before.sql   # the rollback
    docker exec -i autolabel-dev-postgres psql -h 127.0.0.1 -p 14003 -U autolabel -d autolabel_v3 \
        -q -v ON_ERROR_STOP=1 < db-ui/config/schema_v3.sql                      # exit 0 expected

Then confirm: `\d scene_claim` shows `expires_at` nullable, the CHECK lists `finished`, and the
tables the flow needs exist (`media_review_event` is the one the finish writes - a dev DB without it
finishes nothing). A 201 from the claim route, then the same write with `X-Claim-Token`, is the
green.

## Prove the cycle, then put the fixture back

Order: write WITHOUT the claim -> 409 `CLAIM_REQUIRED`; POST `/claim` -> 201 (+ `claim_token`);
same write with `X-Claim-Token` -> 201 and a `correction` row; POST `/api/v3/media/<media>/finish`
-> 201 with `released_claims >= 1` and `scene_claim.release_reason='finished'`.

A media finish freezes the scene (`MEDIA_FINISHED` on every later write) and there is NO v3 re-open
route, so the next pass inherits a dead fixture. Restore it deliberately:

    DELETE FROM media_review_event WHERE media_id='<media>';
    UPDATE artifact_version SET final_key=NULL, finished_at=NULL, finished_by=NULL WHERE final_key IS NOT NULL;
    DELETE FROM decision WHERE decision_id='<the finish's decision>';
    UPDATE scene SET state='queued', updated_at=now() WHERE scene_id='<scene>';

then claim and `DELETE /claim` once, so the scene ends `queued` with zero live claims.

## Traps

- "until when" does not exist any more: `v3_claim._claim_row` returns holder + claimed_at only, and
  `workbench_v3.js` says NO CLOCK. An `expires_at`/`renewals`/`release_reason='expired'` row in the
  table is history from the retired lease, not a live state.
- A released row never blocks: `live_claim` is `released_at IS NULL`. Do not hunt "stale claims"
  before checking that the route can INSERT at all.
- The dev DB can be behind the DDL in tables as well as columns; the catalog diff
  (`schema_v3.catalog.sql` against the dev DB) names every gap at once.
