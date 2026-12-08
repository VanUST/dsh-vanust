---
name: "prove-idempotent-schema-on-disposable-postgres"
description: "Prove a fresh-only DDL + apply/verify by applying it twice on disposable Postgres databases, gate tables/constraints/indexes, and run negative controls (empty DB, violating row, legacy reference) then drop everything."
metadata:
  evolvedFrom: "task-mw9g2b3t-dowk0l (db-ui v2 schema_v2.sql + infra/schema_v2.py), commit b99b6307 on arch/dbui-v2"
  evolvedAt: "2026-11-09T15:59:54.705Z"
---

# Prove an idempotent schema on a disposable Postgres

## When to use
You added a fresh-only DDL + apply/verify module and must prove it applies twice from empty, passes table/constraint/index gates, fails when the schema is absent or a legacy table is required, and leaves no database behind - without touching a live DB.

## Procedure
1. Connect to the maintenance database of a scratch Postgres with autocommit and CREATE DATABASE rights. Create TWO databases: one for the real apply, one that stays EMPTY (the negative control).
2. Apply the DDL, commit, record the table count and the recorded schema hash; apply AGAIN, commit, and assert: same hash, same table count, one row in the version table.
3. Verify G1 with information_schema: `to_regclass('public.'||name)` for the expected table list; one PRIMARY KEY per table; the critical FK edges via information_schema.table_constraints + key_column_usage + constraint_column_usage (constraint_column_usage only works for single-column FKs); `pg_indexes` for named indexes; `table_constraints` UNIQUE grouped by column set for named unique columns; and the stored hash equals the file's sha256.
4. Verify the domain invariants (G2) as zero-count SQL queries (artifact<->blob, producer present, blob refcount, cross-scene proposal, frame-space/anchor agreement, dangling outbox op). Seed a VALID row set, assert all zero.
5. NEGATIVE CONTROL: insert one violating row (e.g. a proposal in scene B referencing an artifact of scene A) and assert the corresponding count becomes 1 and ok False. Delete/fix it afterwards.
6. EMPTY-DATABASE CONTROL: run the same verify against the empty database; it must return ok False with the full missing-table list, not raise. Guard any query against tables that may not exist (query to_regclass first).
7. LEGACY GUARD: assert the DDL names no legacy table. Strip SQL comments (`--...` and `/*...*/`) BEFORE the word-boundary match, or the prose that explains the design trips the guard on words like 'artifact'.
8. CLEANUP: close the connections, then `DROP DATABASE IF EXISTS "name" WITH (FORCE)` (plain DROP fails while a connection lingers), and assert `pg_database` no longer lists the names.

## Failure it prevents
A schema that only appears to be idempotent (second apply changes tables or the hash), a gate that silently passes because a table/constraint/index is missing, an invariant check that cannot fail, an empty-DB verify that crashes instead of reporting, and a proof that leaves scratch databases behind.

## Evidence
task-mw9g2b3t-dowk0l (db-ui v2 schema, 2026-11-09): commit b99b6307 on arch/dbui-v2 - 31 tables, twice-from-empty same sha256, G1 ok, G2 valid 0s, cross-scene control caught, empty-DB control 31 missing tables, guard caught 'scene_correction', leftover databases [].
