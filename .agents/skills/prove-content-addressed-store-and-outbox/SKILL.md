---
name: "prove-content-addressed-store-and-outbox"
description: "Prove a sha-addressed store, outbox, producer registration, materialisation worker, artifact resolver and the new-scene registration hook (non-raising, post-commit, idempotent)."
metadata:
  evolvedFrom: "task-mw9g6tl9-k6pzuu + task-mw9gcl7r-ekyd4t + task-mw9gpaj3-5uv4ak + task-mw9jfthw-pjmzx1, commits 31d79ed0 / 7554a952 / ad7a66e8 / 0c24a6d7"
  evolvedAt: "2026-11-09T17:35:35.571Z"
---

# Prove a content-addressed store + DB outbox

## When to use
You added an immutable blob store (sha-addressed files) and a storage_op outbox, and must prove byte identity, dedupe, crash atomicity, corruption refusal, refcount-gated deletion and outbox claims/transitions without a live deploy.

## Procedure
1. Filesystem half, in a temp root: write the same bytes twice -> first created, second deduped, exactly one file named <sha256>, read bytes identical, verify ok.
2. write_file of the same content must land on the same address and dedupe.
3. CRASH TEST: after staging bytes, patch `os.replace` to raise OSError; assert the call raised, the final blob path does NOT exist (no partial blob), and a later write of the same bytes succeeds. Also plant an orphan in the staging dir and assert cleanup_temp removes it.
4. CORRUPTION: append one byte to the stored file; verify must report BLOB_CORRUPT, read_bytes must refuse, and a dedupe write of the original bytes must ALSO refuse (never trust the name, never overwrite an immutable blob).
5. DB half on a disposable Postgres (apply your schema): register the blob, insert one artifact_version -> refcount 1; a second artifact -> 2; delete one -> 1; delete both -> 0 and `unreferenced_blobs` lists it; deletion must be refused while referenced and remove the file at 0.
6. OUTBOX: enqueue two ops, assert FIFO pending; claim with TWO SEPARATE connections (the second sees the first row locked) -> different op_ids, state running, attempts 1; finish one done and one failed(error) and assert state/last_error; pending empty.
7. TRANSACTIONAL ENQUEUE: enqueue on one connection WITHOUT commit -> a second connection must not see it; commit -> it appears.
8. Make every proof flag a boolean (`count == 1`, not the raw count) - a raw 0 in the checks list silently flips `ok` to False.
9. Cleanup: `DROP DATABASE ... WITH (FORCE)`, remove the temp root, assert both are gone.

## Failure it prevents
A store that trusts a filename (corrupt bytes served), a crash that leaves a partial blob, a duplicate write that creates a second file, deletion of a referenced blob, and an outbox where two workers claim the same op or an uncommitted op leaks.

## Evidence
task-mw9g6tl9-k6pzuu (db-ui v2 blob store, 2026-11-09): commit 31d79ed0 on arch/dbui-v2 - all filesystem/registry/outbox checks true, disposable DB dropped, temp root removed.
## Adding a producer-output registration adapter
- Keep the source READ-ONLY: hash the file first, copy by default (never touch the legacy inode), and only then publish; verify after publish so a moved source cannot be registered under a stale address.
- Register blob + artifact_version + the materialise outbox row in ONE transaction; use a deterministic artifact id from (scene, kind, version, sha) so a repeat names the same row.
- Idempotency = lookup by (scene, kind, version): same blob -> deduped, no new rows/op; different blob -> CONFLICT (immutable versions), never overwrite.
- Rollback: on any failure roll back the transaction AND delete the blob file only if this call created it and no artifact row references its sha (a shared address must survive; check after the rollback).
- Prove with REAL producer fixtures: registered sha == sha256(source), stored bytes equal, frame_space/provenance fields equal the descriptor, the source's sha+mtime unchanged, re-registration deduped with unchanged counts, different content -> conflict, enqueue failure -> 0 rows and the orphan gone, then a successful retry.
## Adding a materialisation worker + immutable artifact resolver
- Worker: claim ONE pending op, COMMIT the claim (release the row lock so other workers see it running), then process; finish done/failed and commit. Re-running must not re-claim a done op; a failed op stays failed until an explicit requeue (attempts increment on each claim).
- Profiles: write the hot copy (exact bytes) and cold copy (gzip) under a v2-OWNED root, atomically (temp + rename), and treat an existing verified profile as a no-op. Prove cold decompresses to the blob and hot equals the blob bytes.
- Failure proof: patch the profile writer to raise; assert the op is failed with attempts 1 and last_error, that another drain does not pick it up, that requeue -> pending -> done bumps attempts to 2.
- Resolver: verify sha256, byte size and frame_space on EVERY read; ETag = the sha256 in quotes; Accept-Ranges: bytes; one Range -> 206 with Content-Range (invalid -> 416 `bytes */size`); If-None-Match -> 304. Corrupt the stored file and prove the read refuses (409) and recovers after restoring the bytes.
- BFF: DTOs carry ids/numbers/states and a `bytes_endpoint` API route only; run a recursive string scan for filesystem markers (`/data`, `\`, `pending/`, `cache/`, `.parquet`, `/tmp/`). Prove 401, 404, 409, 304/206/416 and an outage 503.
- Trap: a static 'no legacy table' guard must match SQL references (`FROM|JOIN|INTO|UPDATE <table>`), not the bare English word - the v2 concept 'artifact' collides with a legacy table name.
## Wiring registration into an existing store path
- Keep the legacy transaction untouched: run the hook AFTER it commits, on its own connection, and make the hook non-raising (return a dict; never throw). Prove isolation with an unreachable v2 DSN: the call returns ok False and a marker row written by the legacy path is still there.
- Register the scene shell first (media upsert, scene insert-if-absent, manifest hash-idempotent generation), then the artifacts; a manifest hash change bumps the generation once.
- Changed outputs: pick the next free version per kind when the content differs from the existing version (otherwise the immutable-version conflict aborts the whole registration).
- Prove the CLI backfill twice: first creates, second dedupes with identical counts.
- Pipeline API seam: the call goes after the store's log/commit; verify the source order in the proof (a call placed inside the transaction would let a v2 failure roll the legacy store back).
