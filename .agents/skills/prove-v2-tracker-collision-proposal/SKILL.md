---
name: "prove-v2-tracker-collision-proposal"
description: "Prove or benchmark this repo's v2 tracker assist (clip frames, collision proposal, method choice) on a disposable DB: real scene, stop/extend/choice fixtures, no writes."
metadata:
  evolvedFrom: "task-mwasxek9-70hvww Phase 4a2: db-ui/tests/scratch_track_v2_proposal_proof.py — 48 checks, exit 0, all six proposal outcomes proved on media_1cc37117f5_scene_0000."
  evolvedAt: "2026-11-10T14:55:27.479Z"
---

# Prove a v2 tracker assist run: clip frame source + collision proposal

Use when a db-ui change must show that the tracker assist works on a **v2-only scene** (no
legacy scene store) and answers a collision-aware proposal without writing.

## 1. Frame source must be the clip artifact, not the legacy scene store
- `core.frames.load_scene(conn, scene_id)` + `corrections._assist_frame_reader(scene)` are the
  LEGACY path: on a v2-only scene they raise/return None, which the v2 gateway reported as
  `SCENE_UNREADABLE`.
- The v2 replacement (see `db-ui/infra/track_frames.py`):
  `scene_clip.clip_artifact(conn, scene_id)` -> `review_pack.verified_path(store, clip)` ->
  `tracker_methods.ClipFrameReader(path)`. The clip ordinal IS the box frame index.
- Prove no legacy read at runtime: monkeypatch `core.frames.load_scene` and
  `core.corrections._assist_frame_reader` to raise and count, then run the job — it must still
  answer `done` with `{'load_scene': 0, 'assist_frame_reader': 0}`.

## 2. Existing-box evidence (there is no v2 origin column)
`infra/track_frames.existing_tracks()` folds:
1. the newest live `artifact_version` row with `kind='tracks'` (produced, origin `assistant`),
   decoded with `infra.frame_codec.track_reader`;
2. `correction` rows of the scene: any row naming a `track_id` marks that track `human`, and a
   payload with `box`+`frame_idx` is also a box at that frame;
3. `mask_proposal` rows with `state='accepted'` and a `target_track_id` mark that track
   `confirmed`.
An unreadable tracks artifact must REFUSE (typed `COLLISION_EVIDENCE_UNAVAILABLE`); scanning
with empty evidence would report "no collision" as a guess.

## 3. The disposal proof harness (copy the shape of scratch_v2_assist_proof.py)
- Postgres is reachable from the host at the docker bridge IP (`docker inspect -f
  '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' autolabel-postgres`), user
  `autolabel` / `autolabel_dev`; create a `v2_track_<pid>_<stamp>` DB, `schema_v2.apply` it,
  DROP it `WITH (FORCE)` at the end and assert no leftover.
- Real scene fixture lives at `/tmp/real_scenes/pending/real/media_1cc37117f5_scene_0000`
  (305-frame 640x368 clip, `masks.parquet` GT, `tracks.parquet` track `1` class `AIR`).
  Register it with `v2_registration.attempt_registration(scene_id=..., dataset_id='real',
  media_id=..., data_dir='/tmp/real_scenes', dsn=..., store_root=...)`.
- Seed box: derive GT from `mask_format.label_plane.read_frame(masks.parquet, frame)`; frame 0
  is `[579, 217, 34, 22]`.
- Collision fixtures: copy the REAL folder into your own temp root, rewrite
  `scene_id`/`media_id` in `manifest.json`, and write a `tracks.parquet` with pyarrow columns
  `frame_idx, track_id, class, class_score, bbox_x, bbox_y, bbox_w, bbox_h, visibility,
  occlusion_score` (GT boxes shifted to the frame range you want the collision to start).
  One fixture per outcome: same class -> extend; other class -> choice_required(label_mismatch);
  two tracks -> choice_required(multiple_candidates); a correction on the track -> stop
  (human_track); an accepted proposal -> stop (confirmed_track); no tracks artifact -> create;
  no clip artifact -> failed `V2_NO_CLIP`.
- Write the human correction through the product route
  `POST /api/v2/scenes/<id>/corrections` — it REQUIRES `dedupe_key`, and without it answers
  503 `V2_DB_UNAVAILABLE: ValueError: dedupe_key is required` (that costs a retry).
- A tracker job body: `{'kind':'tracker','scene_id':…,'generation':…,'frame_idx':…,
  'client_job_key':…,'prompt':{'track_id','box','direction','max_frames','label'}}`; poll
  `GET /api/v2/assist/jobs/<id>` and read `result.proposal` / `result.collision`.

## 4. What to assert
- `state == 'done'`, `boxes` non-empty, mean IoU of the boxes against the mask GT >= 0.6,
  coverage 1.0 (real measurement, not a fabricated box).
- forward seed `0` and backward seed `304` both work; backward ends at `303` — **the chain
  never emits the seed frame**, it measures `seed ± 1 …`, so do not assert `last_frame == 304`.
- proposal action/reason/target per fixture; `collision.candidates[i]` carries
  `track_id, origin, confirmed, class, frames, max_iou, frame_iou`.
- stop cuts the boxes: `last_frame < stop_frame`, and `stopped.frame_idx` names the collision.
- no writes: `artifact_version` and `correction` counts unchanged across every job
  (`assist_job` rows are the ledger and are expected).

## Benchmark a tracker method before changing the assist selection
1. The deployed db-ui image carries **plain opencv-python, no contrib**: only `ncc`, `klt`,
   `mil` are available there; `kcf`, `csrt`, `mosse` need the contrib wheel. A "KCF loses the
   object in 1 frame" live report therefore cannot be reproduced on the host wheel at all.
2. To reproduce the deployed selection, install the SAME version with contrib into an isolated
   dir and use it only via PYTHONPATH (no system change):
   `pip install --no-deps --target /tmp/ocv_contrib opencv-contrib-python-headless==4.13.0.90`
   (4.13.0.**90** exists; 4.13.0.88 does not), then `PYTHONPATH=/tmp/ocv_contrib python3 …`.
3. Bench through the PRODUCTION chain (`api.track_api.track_chain`) with the production gate,
   not a private loop: seeds 0 and 150 forward + 304 backward for 40 frames, plus one
   100-frame run; score every returned box against the scene's mask label plane
   (`mask_format.label_plane.read_frame`), and report frames / mean IoU / cov@0.5 / min IoU /
   ms per frame / stop reason. Harness: `db-ui/tests/scratch_tracker_small_bench.py`.
4. Measured on media_1cc37117f5 (34x22 AIR): **ncc** 40/40/40 frames, IoU .889/.876/.859,
   cov 1.0, 7.7-22.9 ms/ft (100 fr: .758, cov 1.0); klt 40/40/40, .833/.859/.894, 5.9-15.2;
   csrt 6/12/31; kcf 1/0/3; mil 0/0/0 (4 s/run); mosse 0/0/2. Pick a method that is available
   in the deployed wheel (ncc/klt) unless you are also changing the image.
5. Integrating the choice must not touch `core.tracker_methods.select_review_method` (it owns
   the reviewer's stored materialisation): add an assist-only selector in `api/track_api.py`
   and report BOTH — `policy_method` (the reviewer policy) and `method` (the run's answer).

## Traps that cost time
- `ls | head` hid `tracks.parquet` in the real scene folder — check the whole folder before
  asserting "the scene has no existing tracks"; the real job legitimately proposes `extend`
  to track `1`, not `create`.
- `import web.app` cannot be used to prove the route wiring locally: it needs the legacy DB
  (`WEB_APP_SECRET_KEY`, `WEB_APP_DB_PASSWORD`, a populated `user` table). Register
  `v2_assist`, `v2_bff` and `track_api` on a bare Flask app instead — that is the import order
  that would expose a cycle.
- Werkzeug request logs land in stdout and break `json.load` of the proof output; find the
  first `{\n` before parsing.

## Evidence
task-mwasxek9-70hvww: `db-ui/tests/scratch_track_v2_proposal_proof.py`, exit 0, 48/48 checks —
real scene 40 measured boxes (mean IoU 0.833, coverage 1.0, `extend` track `1`, candidate IoU
0.95 on frames 1..40), stop fixtures cut at 9/9 boxes before frame 10, artifact and correction
deltas 0, legacy calls 0.
