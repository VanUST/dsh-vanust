---
name: "restore-rehearsal-that-can-fail"
description: "Prove a backup restore rehearsal is real: restore into a TEMPLATE template0 scratch DB, compare stated facts, and show two reds (a truncated gzip member and a dump cut inside a valid gzip)."
metadata:
  evolvedFrom: "task-mwev3vor-1w0djo (CONFIG, autolabel durability part 2, 2026-11-13): scripts/restore_rehearse.sh + make backup-restore-rehearse, green 33/33 tables + catalog hash + row counts, red on a truncated gzip and on a valid gzip whose SQL dump was cut mid-COPY."
  evolvedAt: "2026-11-13T11:43:17.020Z"
---

# A restore rehearsal that can fail

## When to use
A backup job writes archives (pg_dump / pg_basebackup / a tarball) and you must prove a restore
works — or an audit says "no restore has ever been rehearsed". A check that restores nothing, or one
that exits 0 whatever it finds, is worse than none: it turns "unproven" into "green".

## Procedure
1. **Restore, do not inspect.** Resolve the newest archive, then run a real restore into a scratch
   database on the same cluster. For a plain `pg_dump --clean --if-exists | gzip` archive:
   ```
   createdb -T template0 "$S"                       # TEMPLATE template0 = a truly empty target
   gunzip -c "$ARCHIVE" | psql -X -q -v ON_ERROR_STOP=1 -d "$S"
   ```
   `-X` (`--no-psqlrc`) and `template0` are in the PostgreSQL 16 pg_dump docs: a stray .psqlrc or a
   template1 addition makes a rehearsal differ from the real restore. Drop `$S` in a `trap ... EXIT`
   on every path.
2. **Compare a STATED set of facts, live vs restored** — print each one:
   * public table count: `SELECT count(*) FROM pg_tables WHERE schemaname='public'`
   * a schema hash computed the same way on both sides, e.g.
     `SELECT md5(string_agg(table_name||'.'||column_name||':'||data_type, ',' ORDER BY table_name, column_name)) FROM information_schema.columns WHERE table_schema='public'`
   * a row count per stated table (the business tables, not `pg_class` estimates)
   Any difference ⇒ exit non-zero. A stored hash (`schema_version.schema_sha256`) is better when it
   exists; the computed hash works for any archive.
3. **Prove the check can fail with TWO reds** (the second is the one people miss):
   * **truncated member**: `head -c <half> archive > /tmp/bad.sql.gz` → must fail before restoring
     (`gzip -t archive || fail "archive is INCOMPLETE or corrupt: $(gzip -t archive 2>&1)"`).
   * **cut inside a VALID gzip**: `gunzip -c archive | head -n 200 | gzip > /tmp/cut.sql.gz` → gzip
     passes, the restore may even "succeed" into a half-empty database, and ONLY the compared facts
     catch it (`TABLE COUNT differs: live=33 restored=1`). Quote this red in the report; it is the
     difference between a shape check and a restore rehearsal.
4. **Record the outcome where an operator/healthcheck reads it** (`restore_ok` on the backup-run row),
   in every path including the early failures — otherwise the previous green survives a red run. Pass
   the run id explicitly; do not overwrite a good run from a manual red test.
5. **Schedule it in the job that writes the archive**, not in a separate cron: rehearse the archive
   just written and set the flag on that run's row. A rehearsal nobody runs is a document.

## Failure it prevents
A "backup" that has never been restored, a rehearsal that always exits 0, a red test that marks the
production run failed because it reused the live run id, and a truncated/partial archive (an old job
killed mid-dump leaves a 20-byte .gz) being counted as a backup.

## Evidence
task-mwev3vor-1w0djo (autolabel durability part 2, 2026-11-13): `scripts/restore_rehearse.sh` +
`make backup-restore-rehearse`. Green: 33/33 tables, catalog hash equal, media_raw 2/2, scene 5/5,
exit 0. Red 1: `head -c 12000` of a 30418-byte archive → "archive is INCOMPLETE or corrupt: ...
unexpected end of file", exit non-zero. Red 2: `gunzip -c | head -n 200 | gzip` → gzip OK, restore
"succeeded" into 1 table → "TABLE COUNT differs: live=33 restored=1", exit non-zero.
