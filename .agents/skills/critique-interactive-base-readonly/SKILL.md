---
name: "critique-interactive-base-readonly"
description: "When asked to attack the v3/db-ui interactive design read-only: prove missing auth, pool exhaustion, publish truth and fold duplication from the live stand and code, without writing to the corpus."
metadata:
  evolvedFrom: "task-mwdfj7et-8disvp (CRITIC critique of the interactive base, 2026-11-12)"
  evolvedAt: "2026-11-12T10:58:24.701Z"
---

# Critique the autolabel interactive base read-only

Use when asked to attack the v3/db-ui interactive design before more features are built, and every
finding must carry a reproduction without writing to the live corpus.

## Reach the pieces

```bash
ssh pkrv@10.1.94.200 'cd /SSD/pkrv/autolabel && make status'
ssh pkrv@10.1.94.200 'export DOCKER_HOST=unix:///SSD/pkrv/autolabel/run/docker.sock; docker ps'
# db-ui on 127.0.0.1:14080 (host), v3 DB = autolabel_v3 on postgres:14003
ssh pkrv@10.1.94.200 'export DOCKER_HOST=unix:///SSD/pkrv/autolabel/run/docker.sock; \
 docker exec autolabel-postgres psql -U autolabel -d autolabel_v3 -p 14003 -Atc "<query>"'
```

Read `db-ui/api/v3_scene.py`, `v3_write.py`, `v3_ops.py`, `v3_fold.py` and
`db-ui/web/app.py:2840-2910` (the v3 pool). Compare with `created_at`/`decided_at` in the DB: the
live v3 rows are test traffic, so quote timestamps for every count.

## Proofs that need no writes

- **No auth:** grep the v3 modules for `require_session` (0) and send an invalid write body with no
  cookie. `400 BAD_DECISION` / `400 BAD_BODY` (not 401) proves the route executed anonymously.
- **Pool exhausted → 500:** fire 20 parallel GETs (e.g. `/frames/<n>`); `12×200, 8×500`, and the
  db-ui log carries `psycopg2.pool.PoolError: connection pool exhausted`. The body is Flask HTML.
- **Two sources of truth in publish:** read `artifact_id` derivation (scene+role hash), the
  hard-coded `version 1` and `ON CONFLICT … DO NOTHING`: a re-publish with new bytes keeps the old
  live blob while the response returns the new sha. Confirm the unique index with `pg_indexes`.
- **Fold duplication:** the frame/batch routes use `v3_fold.cached()`+index; `/effective` uses
  `v3_fold.pipeline_boxes()` (fresh parquet read); `v3_write._fold()` is a third, discarded fold.
  Prove agreement today by comparing `/frames/10`, `/frames?from=10&to=10` and
  `/effective?frame=10` bodies, then show the cache key `(scene, effective_state.revision)` is not
  bumped by publish/split/merge.
- **Derived counts:** `_scene_row` subtracts `len(deleted_frames)`, the image route bounds by that,
  the geometry route by `frame_count_stored`, the delete guard counts correction rows. Cite lines.

## Traps

- A missing FK is visible in `\d decision`; the accepted-artifact guard is truthiness only.
- `start_s/end_s` are absent from the publish INSERT (defaults 0); a non-zero live row means a
  backfill outside the code — say so, do not credit publish.
- Another agent may be writing/cleaning the same v3 DB (corrections and effective_state can vanish
  between two queries). Re-query before quoting a count and stamp the time.
- Do not POST a real decision/mark/publish to test idempotency; the code citation is the evidence.

## Write the verdict

`reports/redesign/CRITIQUE_BASE.md`: the one-regret paragraph first, then findings tagged 2ST / VDD
/ MSM / CNA with reproduction, why-later, design change, cost now-vs-after; three tiers with a short
Tier 1; a documents-vs-code table with the side that should change; the non-interactive API boundary
judged but not redesigned; and the evidence commands at the end.
