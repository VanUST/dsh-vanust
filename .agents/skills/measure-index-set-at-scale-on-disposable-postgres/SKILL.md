---
name: "measure-index-set-at-scale-on-disposable-postgres"
description: "A design claims an index set or a p95 budget for a database read: measure it on a disposable same-major Postgres at the real size AND ~30x, with the product's exact query text, before/after."
whenToUse: "Use when a design/ADR document must state an index set, a query budget or \"this will scale\", and you would otherwise extrapolate from a live DB that is small (tens to hundreds of rows) or from EXPLAIN on a stopped stack."
metadata:
  evolvedFrom: "task-mwc4zfes-xhxigb (v3 data layer design, 2026-11-11): reports/redesign/DESIGN_DATA_LAYER_V3.md §7. Measured on a disposable local PG 16.14 seeded to the measured corpus shape: v2 index set at 20 000 scenes gave 11.49 ms (newest-first list), 27.72 ms (queue), 25.02 ms (source filter) vs 0.35/1.67/1.12 ms with the v3 partial + computed-column index set; at the real 708 scenes the same queries are 0.52/1.35/1.19 ms, i.e. the real corpus hides the problem entirely."
  evolvedAt: "2026-11-11T13:20:55.437Z"
---

# Measure a candidate index set on a disposable Postgres

## When to use
A design document must state an index set, a query budget or a p95, and the live database is either
small (hundreds of rows, everything sub-millisecond) or unreachable. Never write "this will scale" or a
latency number you did not execute.

## Procedure
1. **Find a same-major Postgres you may write to.** Check local containers first:
   `docker ps --format '{{.Names}}\t{{.Image}}' | grep -i postgres`. Do NOT seed a live/stand database.
2. **Read the container's superuser from its env, not from habit**
   (`docker inspect <c> --format '{{range .Config.Env}}{{println .}}{{end}}' | grep POSTGRES`).
   A stack container often has `POSTGRES_USER=autolabel`, so `psql -U postgres` fails with
   `FATAL: role "postgres" does not exist`. Use the real role: `docker exec <c> psql -U <user> -d <db>`.
3. **Build two corpora: real size and ~30x.** Take the counts from the audit
   (media, scenes, artifacts per scene, claims, events) and write a seed generator that takes the counts
   as arguments. Create a fresh database per scale, so the same queries run on both.
4. **Copy the product's query text verbatim** from the module that issues it (queue page, list endpoint)
   including `ORDER BY`, the `WHERE` predicates and the `LEFT JOIN`. A paraphrased query measures your
   paraphrase, not the product.
5. **Measure the baseline with `EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)`.** Record `Execution Time` (not
   planning time) and the plan node that dominates (`Seq Scan on scene`, `Sort Method: top-N heapsort`).
   Seed before measuring, then `ANALYZE` — an un-analyzed table measures default estimates.
6. **Apply only the candidate changes** in one file: partial indexes, `(col, col)` covering indexes,
   a stored computed column replacing a `NOT ILIKE` filter, the read-model table. Re-run the same
   queries and diff the numbers.
7. **Measure the read-contract variants too.** A candidate that returns more rows can be slower in the DB
   while removing N round trips and N file opens (e.g. 13 rows/scene x 50 = 7.18 ms vs 4 rows/scene x 50
   = 4.18 ms, plus 50 parquet opens eliminated). Report both and let the contract scope the predicate.
8. **Report a table**: query | real scale | 30x old | 30x new | the index that does it. Say which numbers
   are live-measured and which are synthetic; keep the databases for review or drop them explicitly
   (`DROP DATABASE ... WITH (FORCE)`).

## Traps that cost a retry
- `lpad(g::text, 4, '0')` **truncates** ids longer than 4 characters, so a 20 000-row seed dies on
  `duplicate key value violates unique constraint "scene_pkey"` at g=11333 vs g=1333. Use a width that
  exceeds the largest id (`lpad(..., 6, '0')`) or `to_char`.
- Measuring only at the real corpus size makes every index look unnecessary (708 rows = 0.5 ms for a
  query that takes 11.5 ms at 20 000). The point of the harness is the second corpus.
- A generated column cannot be added before the columns it references: `ALTER TABLE ... ADD COLUMN
  final_key GENERATED ALWAYS AS (... role ...) STORED` fails with `column "role" does not exist` until
  `role` lands. Migration order is part of the design, not an implementation detail.
- Do not claim HTTP latency from DB execution time. If the service is down, say "DB slice measured,
  endpoint p95 not measured" and budget the rest.

## Failure it prevents
A design document that promises an index set or a p95 from memory, an index list that duplicates
existing ones, and a "smallest fix" chosen on 4 rows that collapses at corpus scale.
