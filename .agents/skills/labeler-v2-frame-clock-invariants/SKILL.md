---
name: "labeler-v2-frame-clock-invariants"
description: Drive this repo's v2 labeler <video> and frame-state loop over a local Flask server with a disposable DB; avoid the rVFC/seek mapping traps and paused-seek double moves.
metadata:
  evolvedFrom: "task-mwaqzhok-gfxj0x (Phase 3a labeler playback + frame-state read loop, DESIGN); commit 52e07d2f; harness /tmp/v2_phase3a/serve.py"
  evolvedAt: "2026-11-10T14:16:15.346Z"
---

# Prove the db-ui v2 labeler's video/frame-state loop (and avoid the traps that cost retries)

Use when working on `db-ui/web/static/labeler_v2.js` (playback, frame stepping, frame-state reads)
or any `<video>` + `requestVideoFrameCallback` + per-frame API read UI in this repo.

## 1. Serve the REAL product locally instead of route-stub (fastest honest proof)

`/tmp/v2_phase3a/serve.py` is a working harness (`python3 serve.py 8791`; ~20 s boot):

1. `psycopg2.connect(host='172.21.0.2', dbname='postgres', user='autolabel', password='autolabel_dev')`,
   `DROP DATABASE IF EXISTS`, `CREATE DATABASE`, then `schema_v2.apply(conn)`.
2. `v2_registration.attempt_registration(scene_id='media_1cc37117f5_scene_0000', dataset_id='real',
   source_url='s3://real/<scene>', data_dir=Path('/tmp/real_scenes/pending/real').parents[1],
   dsn=..., store_root='/tmp/v2_phase3a/store')` — that scene is a real 305-frame 640x368@30 clip
   with tracks.parquet + masks.parquet. Other fixtures: `media_0149d1b4f3_*` (96 frames),
   `media_056f8a4c8b_*` (small), `no_clip_scene` (no produced clip → typed 503).
3. `Flask(__name__, static_folder=<repo>/db-ui/web/static, template_folder=<repo>/db-ui/web/templates)`,
   a `LoginManager` whose loader returns a user with `is_authenticated=True`, a `/__dev_login?next=`
   route that writes `session['_user_id']`, and a context processor injecting `ui_user`.
4. `v2_bff.register`, `v2_frame_state.register`, `v2_playback.register`, `labeler_v2_page.register`.

TRAP: those three `register(app, conn_factory, store=...)` take a **zero-arg callable returning a
context manager**. Passing a plain function that *returns* one yields
`V2_DB_UNAVAILABLE: 'function' object does not support the context manager protocol` on every route.

Open `/labeling/<media_id>/editor-v2` (the page takes the MEDIA id, not the scene id — with the
scene id every `/scenes/<scene>_scene_0000/*` read 503s).

## 2. The frame-index mapping (all four bugs are real, all four were observed)

- `frameFromVideoTime(t) = Math.round(t*fps - 0.02)`: a frame PTS `k/f` lands on k (float 0.99999
  must still round to k) and a mid-frame time must not round UP to k+1.
- Seek to **(idx + 0.35)/fps**, clamped to `duration - 0.001`: the decoder snaps a seek to the
  NEAREST frame timestamp, so `(idx+0.5)/fps` is equidistant from PTS(idx) and PTS(idx+1) and
  frame 0 lands on frame 1.
- Register `requestVideoFrameCallback` **after** the `seeked` event, never before: a callback
  registered first fires for the OLD frame, and adopting it settles the overlay on the previous
  frame. Also ignore callbacks while `videoEl.seeking`.
- rVFC **does fire while paused** after a seek. Let the clock move the frame only when
  `!videoEl.paused`, otherwise one ArrowRight advances two frames.

## 3. Console/automation traps

- `timeline.setPointerCapture(evt.pointerId)` throws `NotFoundError` for a dispatched
  `PointerEvent` → wrap in try/catch or an automated sweep reports dozens of console errors that
  are the test's, not the product's.
- An in-page soak is the only way to run >120 s: MCP `browser_run_code_unsafe` times out around
  120 s, so install a `requestAnimationFrame` sampler that writes `window.__soak` and read it
  later with a cheap `browser_evaluate`.
- Sample the invariant every rAF: `rendered_frame === overlay.dataset.frame` and
  `painted nodes === 0 || !overlay.classList.contains('is-awaiting')`.
- Expose `window.__v2Perf()` (counts + p50/p95 of input→adopt latency) so a step-latency claim is
  measured, not eyeballed; bucket adjacent steps separately from long jumps (a 300-frame jump
  pays a decoder seek, ~190 ms, and would otherwise blow the p95).
- A soak that starts with the video at the end of the clip silently plays 0 s: check
  `played_s > 0` in the collected summary, not just `duration_s`.

## 4. What "done" looks like

`/frames/<n>/image` requested exactly once (the 202-generating fallback) and never after the video
attaches; `frame-state` count ≈ presented frames; smoke `0→1→2→238→304` with
`presented === rendered === overlay frame` at every pause; 40 adjacent steps p95 well under 100 ms.
