---
name: "reset-ingest-corpus-past-hidden-remnants"
description: "Resetting a labelling/ingest corpus: a DB drop leaves five outside-the-DB remnants that resurrect or block the new dataset — the ordered hunt, the quarantine rule, and the prove-by-paths check."
whenToUse: "Use when a corpus/database reset must actually take effect: the DB was dropped and recreated from the schema but old rows reappear, or a new dataset is accepted yet produces zero rows."
metadata:
  evolvedFrom: "autolabel_pipeline corpus reset, 2026-11-13: task task-mweycprt-0eqz62; the reset recreated autolabel_v3 from schema_v3.sql (66 tables) and media still came back 52 old rows from data/cache/manifests, then 0 new rows from a 401-folder scan because of the cache ceiling used=50/limit=50, plus POLLER_PIN_MEDIA, a merged MEDIA_SOURCE_DIRS and a container-local media_root."
  evolvedAt: "2026-11-13T14:19:01.285Z"
---

# Reset an ingest corpus past the remnants a DB drop leaves behind

Dropping and recreating the corpus database does **not** reset the corpus. Ingest keeps
its own state outside the DB, and each remnant re-populates the "fresh" database or
silently refuses the new dataset. Observed on autolabel v3 (2026-11-13): the DB reset
succeeded and `media` still came back as 52 old rows, then 0 new rows from a 401-folder
scan — five separate causes, each invisible from the database.

## Procedure

1. **Quote the pre-reset state as counts, not memory.** Per-table row counts plus the
   media/scene totals. Take a safety dump first and quote its size and sha256.
2. **Stop every writer and prove silence**: stop the web app, the orchestrator and every
   ingest/worker service; `pg_stat_activity` shows no connection; take two count snapshots
   ~10 s apart and quote that they are identical.
3. **Drop and recreate from the schema file, twice.** Idempotency is the check. Quote the
   table count and verify the tables the product needs are present by name and columns —
   a fresh DDL is the only place a "relation does not exist" 500 gets closed for good.
4. **Now hunt the remnants, in this order.** Each one is outside the database:

   | Remnant | Symptom | Fix |
   |---|---|---|
   | manifest cache (`data/cache/manifests/*.json`) | old media re-registered at app start (`registered: 52`) | remove or quarantine the directory; a cache must never be an input of record |
   | poller pin (`POLLER_PIN_MEDIA=<old id>`) | `dispatch refused — media is not pinned` | drop the pin from env/compose |
   | merged source list (`MEDIA_SOURCE_DIRS` + a host-owned `media_sources.txt`) | the scan set still includes old roots | make the dataset list replace, not merge; check the host list separately |
   | ingest media-root whitelist (`media_root: /media/sources`) | `400 outside the mounted media root` for the new dataset paths | widen the root (here `/media`) — and put it in **compose env**, not in a file inside the container |
   | cache ceiling (`CACHE_MEDIA_LIMIT`, `used=50 limit=50`) | `cache media limit reached … new input is not copied`; scan finds 401, copies 0 | quarantine the cached media so the slots free up; raising the limit only moves the problem |

5. **Re-scan and read the ingest's own summary**: `found=N new=N` proves acceptance; then
   the media rows' **paths** must show the new dataset root — a count alone can be the old
   corpus.
6. **Prove the product path on the new corpus**, not just the counts: one media through the
   real flow (cut → finish media → scene appears → finish scene), quoting each status.
7. **Record what a `docker compose up -d` would revert.** If any service was fed code by
   `docker cp`, say so and name the image rebuild as the release step.

## Traps

- A cache that re-registers rows at startup makes "reset" impossible while it exists.
- A container-local config edit survives `restart` and dies on `recreate` — always find the
  env var that makes it durable.
- Quarantine (move) rather than delete: the action stays reversible and the next person can
  inspect what was there.
- Do not weaken a guard (limit, whitelist) to make a reset pass. Clear what holds the guard
  instead, and if a temporary raise is unavoidable, name its restore step in the same breath.
- The database being empty is **not** evidence that the corpus is reset. Only the paths prove it.
