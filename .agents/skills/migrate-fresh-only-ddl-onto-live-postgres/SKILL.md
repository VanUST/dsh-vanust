---
name: "migrate-fresh-only-ddl-onto-live-postgres"
description: "Apply an additive schema change to a database that already has the old \"fresh-only\" DDL: every new column/constraint must also be an idempotent ALTER, prove it on a disposable copy of the old schema with rows."
metadata:
  evolvedFrom: "task-mwaora2w-9hajvb, commit 3757a1c4 on arch/dbui-v2"
  evolvedAt: "2026-11-10T13:04:24.389Z"
---

# Migrate a "fresh-only" DDL onto a live, non-empty Postgres

## When to use
You change a schema file whose header says fresh-only / `CREATE ... IF NOT EXISTS`, and the target database already exists with data (a deployed DB, or a teammate about to deploy). Fresh-only SQL silently skips every change to an EXISTING table, so the new code fails on the live DB while all your fresh-DB proofs are green.

## Procedure
1. Enumerate the additive changes and split each one: an inline definition (for a fresh database) AND an idempotent ALTER (for the existing one). `CREATE TABLE IF NOT EXISTS` creates a NEW table (and its constraints/indexes) but never touches a table that exists: a new column, a widened CHECK, a new index on an old table all need their own statement.
2. Write the migrations at the bottom of the same DDL file, after all CREATEs:
   - `ALTER TABLE t ADD COLUMN IF NOT EXISTS c TYPE;`
   - widened enum CHECK: `ALTER TABLE t DROP CONSTRAINT IF EXISTS t_col_check; ALTER TABLE t ADD CONSTRAINT t_col_check CHECK (col IN (...));`
   - NAME any new CHECK inside the CREATE TABLE (`CONSTRAINT t_whatever_check CHECK (...)`), so the fresh path and the migration path share one name.
3. A new CHECK on a table that already has rows must be added `NOT VALID`: it skips the initial scan (an old row that would violate it cannot abort the deploy) and is still enforced for every INSERT/UPDATE. Add it only when `pg_constraint` does not already hold it (`SELECT 1 FROM pg_constraint WHERE conname = '...' AND conrelid = 't'::regclass`), in a `DO $$ ... $$;` block, so the fresh DB keeps its valid constraint.
4. Extend the apply/verify gate with a REQUIRED-COLUMNS check (`information_schema.columns`): a missing new column passes every table/FK/index/unique check, so without it verify() reports ok on a DB the migration never touched.
5. Prove three disposable databases, not one:
   a. FRESH: apply twice -> same sha256, same table count, one version row, and the constraint list shows no duplicates (the DROP/ADD must be idempotent).
   b. OLD (the live shape): `CREATE DATABASE`, run the VERBATIM old CREATE TABLEs (copy them out of git: `git show <commit>:path`), seed real rows - including one that would violate the new CHECK - then apply the new file once. Assert: verify() ok with `missing_columns == []`, the old row still readable with the new column NULL, the widened enum value is ACCEPTED by an INSERT, and an INSERT that violates the new CHECK raises CheckViolation.
   c. IDEMPOTENT MIGRATION: apply a second time on the OLD database -> same hash, verify ok, and `pg_constraint` still has exactly one of each constraint.
6. Confirm the intended validation state: on the migrated DB `SELECT conname, convalidated FROM pg_constraint WHERE conrelid='t'::regclass AND contype='c'` must show the new CHECK `convalidated = false` (NOT VALID). Leave the follow-up for the owner: `ALTER TABLE t VALIDATE CONSTRAINT t_..._check;` once the old rows are known clean (`SELECT count(*) FROM t WHERE <violates>`).
7. Do not assume constraint names: a column-level CHECK is named `<table>_<column>_check` and an unnamed table-level CHECK is `<table>_check`. Print `pg_constraint` on a fresh DB once and use the real name in the DROP.
8. Cleanup: `DROP DATABASE IF EXISTS "name" WITH (FORCE)` for each scratch DB and assert none are listed.

## Failure it prevents
Shipping an additive schema file to a non-empty database where the new column or widened CHECK silently never appears (fresh-DB proofs stay green and the feature fails only on the live stack); a new CHECK that aborts the deployment on legacy rows; an apply-twice that accumulates duplicate constraints; and a "migration" that drops or rewrites data instead of altering in place.

## Evidence
task-mwaora2w-9hajvb (db-ui v2 Phase 1a, 2026-11-10): commit 3757a1c4 on arch/dbui-v2. Disposable Postgres: fresh apply twice 36 tables same sha256 cf7f8f87; old-schema DB with a sampled row lacking sampling_fps migrated in place (verify ok, missing_columns [], old row readable, 'playback' kind accepted, new sampled row refused, constraint convalidated=false); cleanup leftovers [].
