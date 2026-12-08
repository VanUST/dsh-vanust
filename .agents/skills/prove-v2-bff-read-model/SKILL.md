---
name: "prove-v2-bff-read-model"
description: "Prove a versioned BFF read model and write contracts (auth/session/CSRF, DTOs without paths, idempotency, lifecycle/queue claims, split/link/range flows, real clip frames/geometry, legacy-page migration, append-only folds, mask contract)."
metadata:
  evolvedFrom: "task-mwaji63f-phxb65 (non-labeler pages migrated), commit 9bef971a, deployed 2026-11-10"
  evolvedAt: "2026-11-10T10:28:02.746Z"
---

# Prove a v2 BFF read model (session/auth/CSRF + scenes DTO)

## When to use
You added a versioned BFF surface (session + read-only read models) over a new schema and must prove auth refusal, the session/CSRF contract, empty and populated read models, query validation, no filesystem paths in DTOs everywhere, and no legacy-table reads, on a disposable database.

## Procedure
1. Mount the BFF module on a minimal Flask app: `Flask(__name__)`, a secret key, Flask-Login's LoginManager, a tiny user with `is_authenticated/username/is_superuser`, and a `user_loader` for that user. Call the real auth module's `init_app(app)` and the BFF's `register(app, conn_factory)`.
2. Add a proof-only POST route decorated with the real `auth.require_csrf` to prove the CSRF accept/refuse path (the read model has no POST route of its own).
3. Unauthenticated: every route must return the existing auth refusal (401 with its own shape). Log in by setting `_user_id`/`_fresh` in `client.session_transaction()`.
4. Session: assert the documented shape (identity, role, csrf header/field/token, capabilities) and that the token is a real session token (>=32 chars).
5. CSRF: POST without the header -> 403, with `X-CSRF-Token: <session token>` -> 200.
6. Empty read: 200 with `scenes: []`, `count: 0`, `next_offset: null`, `empty: true` (NOT 404). Seed rows and assert paging (`limit/offset/next_offset`), the state filter, and that the DTO key set is EXACTLY the documented fields.
7. Bad queries (unknown state, limit out of range, negative offset) -> 400 with the documented code.
8. No factory configured: reset the module-global factory (`configure(None)`) first - a previous `register(app, factory)` in the same process leaks into the next app - then assert 503 with the documented code while the session route still answers identity.
9. DTO path scan: recursively walk every string in the JSON responses and reject markers like `/data`, `\\`, `pending/`, `cache/`, `.parquet`, `res://`, `http`. Timestamps and ids must pass.
10. No legacy reads: the disposable DB contains ONLY the v2 tables (assert the table set equals the schema's expected list), so successful reads prove no legacy dependency; additionally scan the BFF source (comments stripped, and strip its own legacy-name constant) for legacy table names.
11. Cleanup: `DROP DATABASE ... WITH (FORCE)`, assert none left.

## Failure it prevents
A BFF that serves read models without auth, a session contract that omits the CSRF token, an empty read rendered as an error, query parameters silently ignored, a DTO leaking a server path, and a module that still reads a legacy table while claiming v2.

## Evidence
task-mw9g71s1-0c8sl6 (db-ui v2 BFF, 2026-11-09): commit e51b480b on arch/dbui-v2 - 401/403/200/400/503 contract proven, DTO path scan clean, only-v2-tables, disposable DB dropped.
## Extending it to append-only semantics (tags / vocabulary / events)
- Fold, do not trust a derived column: read the mutation rows ordered by `(at, id)` and fold in Python (add sets, remove clears, edit drops the old identity and sets the new).
- Every write carries a client `dedupe_key`; store it in a mutation row with a UNIQUE/PK constraint and return `deduplicated: true` on the repeat WITHOUT appending. Prove the repeat leaves the row count unchanged.
- Replace = diff against the current effective set inside one transaction (additions + removals as separate rows); assert the appended counts and the final fold.
- Explicit spans: an instant is `end_s IS NULL`, a span requires `end_s > start_s`; identity is the formatted `(start_s, end_s)` pair. Validate flat and inverted spans -> 400, and an edit/remove of an unknown identity -> 404.
- Vocabulary deprecation is a column plus an append-only mutation row; prove the read exposes `deprecated_at` and that writes into an unknown namespace/value are 400.
- Prove the produced set (source != 'human') stays visible after a replace removes it from the effective set: produced is evidence, effective is the fold.
## Adding a mask/correction write contract
- Contract module first: a `ContractError(code, message, status)` and one validator per write (correction, proposal) that takes the artifact row the request names.
- Enforce the artifact's own facts, not the request's claims: declared frame_space must equal the artifact's; the artifact's anchor policy decides whether anchor fields are required (409) or forbidden (400); a supplied artifact_sha256 that differs is a 409 STALE_VERSION.
- Regions: box within the artifact width/height and frame_idx within frame_count (400); a region op is APPEND-ONLY - prove the artifact blob bytes are byte-identical before/after and still verify.
- Dedupe: the schema's UNIQUE(dedupe_key) makes a repeated write a read-back of the first row; assert the ledger count does not grow and `deduplicated` is true.
- Frame filtering: a correction with payload.frame_idx appears only at its frame; a track-wide op appears everywhere. Assert the ops per frame, not just counts.
- Proposals/coverage: create -> proposed, coverage upsert -> checked/checked_by, list-read shows the same coverage; missing anchor 409, wrong frame_space 409, coverage on an unknown proposal 404.
- The read models (boxes/tracks/masks) return produced artifact descriptors + the correction overlay; scan every response recursively for filesystem markers.
## Adding a lifecycle/queue write contract
- Lock first: `SELECT ... FOR UPDATE` on the scene row, then validate the state graph, then UPDATE + INSERT the state event, then commit. Prove atomicity by forcing the event insert to fail and asserting the state is unchanged and the event count is 0.
- Terminal scenes must be excluded STRUCTURALLY in the queue SQL (`state IN (queue states)`), not filtered afterwards; assert the terminal ids are absent from the projection.
- Mine filter: the claim stores the reviewer as typed; match with `lower(c.reviewer) = lower(%s)` and prove it with a claim stored in a DIFFERENT case than the session identity, plus another reviewer's claim excluded.
- Claims: one live claim per media (the partial unique index), renew for the same reviewer (case-insensitive), refuse another reviewer with 409, and prove the expired-lease takeover releases the old row with a reason.
- Idempotency: a transition to the CURRENT state returns `deduplicated: true` and appends no event; finalise with the same artifact is a read-back, with another artifact is 409 FINAL_CONFLICT.
- A generic POST route `/scenes/<id>/<action>` must not shadow the earlier static sub-routes (`/tags`, `/events`, `/corrections`, ...); Werkzeug prefers static segments, but re-run the whole proof suite to be sure.
- Watch parameter order when the SQL has a JOIN placeholder before the WHERE placeholders: build the join params first, then the state params (a swapped order silently matches nothing).
## Adding split/link/range/late-add flows
- A split must return an EXPLICIT request row (id, status requested, frame_idx, frame_space, next step) or a typed refusal; prove a repeat dedupe returns the SAME id and that a terminal scene / out-of-frame / wrong-frame_space / foreign-artifact request is refused with a distinct code.
- Model the request lifecycle separately from the scene: cancel -> cancelled (repeat = dedupe), restore -> requested only while the scene is non-terminal, applied is terminal for both cancel and restore.
- Links: prove pair reuse (same pair, different dedupe -> same link id), self-link 400, cross-media 400, unknown scene 404, and both endpoints list the link.
- Range corrections: validate start<=end and end<frame_count AND the declared frame_space == the artifact's; then assert the artifact's bytes are byte-identical and the blob still verifies (append-only).
- Late track add: same append-only check, and assert the new track is visible in the scene's tracks read.
- Schema ordering trap: a new table that REFERENCES artifact_version must be defined AFTER it in the DDL (fresh-apply failed with UndefinedTable until the block moved).
## Adding real clip frames + native geometry
- Register the produced clip as an artifact with a stable marker (e.g. producer='clip'); the frame endpoint resolves THAT artifact's verified blob, never a legacy cache path.
- Geometry must come from the manifest CLIP block (width/height/fps/frame_count of the clip), not the review-sample top-level frame_count; prove the HTTP values == the clip artifact row == ffprobe of the source file.
- ffmpeg single-frame extraction: the filter must be passed as one argv element `select='eq(n\,IDX)'` (the escaped comma and the inner quotes matter), and the temp file must KEEP a .jpg suffix (the image2 muxer picks the format from it) before the atomic rename.
- Prove byte-identity: serve frame 0 and the last frame, then extract the same frames directly with the identical ffmpeg command and compare bytes; ffprobe the served image for native dimensions.
- Coordinate contract: expose width/height in the geometry/grid, and refuse a box/anchor beyond them with a typed error (REGION_OUTSIDE). The shell overlays should scale by the image's natural size.
- No-clip scene: geometry_source 'scene' and the frame route a typed 503 (V2_NO_CLIP) - never fabricate an image. Prove large (1920x1080) and small (270x480) real scenes.
- The JS adapter's synthetic fixture must be reachable only in explicit fixture mode or when the route is absent (405/501), never to hide a real 404/503.
## Migrating legacy pages to v2 (server-rendered)
- Add a v2 page module + ONE shared template (`v2_simple.html`): v2 header/nav, a columns/rows table, an explicit `empty_text`, and an `error` banner returned with 503 on a v2 outage. Every page route requires the session (redirect to /login?next=...).
- Redirect the legacy URL to the v2 page with an app-level `before_request` map (GET only, exact paths) when the v2 database is configured; keep `?legacy=1` (or no v2 configuration) as the legacy fallback. Never match subpaths (/review/<scene>) or /api.
- Read each page's data server-side from v2 (scene_final+scene, scene.state='rejected', tag_value, ui_user_profile) with LIMITs; render an honest empty state when v2 has no rows — do not fabricate legacy data.
- Prove on the deployed stack: every legacy URL 302s to its v2 page and every `?legacy=1` returns 200; every v2 page 200s with auth; an anonymous request 302s to login; capture the empty states; check the image contains the new module/template.
- State the layout decision: the migrated pages use the v2 workspace table skeleton, not the legacy photo-grid layout — say so instead of implying pixel parity.
