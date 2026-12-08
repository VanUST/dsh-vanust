---
name: "prove-live-assist-streaming-on-autolabel-stand"
description: Reach the autolabel stand's services and v2 ledger from the stand host to measure mask-assistant streaming, find where progress or frames is dropped, see what a cancel leaves, or route around the leaked db-ui mask quota.
metadata:
  evolvedFrom: "task-mwc5ieyt-y4b9yt and task-mwc7vcel-xxi6hf (CRITIC live baselines, 2026-11-11)"
  evolvedAt: "2026-11-11T14:40:06.129Z"
---

# Prove live assist streaming / rate / drop points / cancel on the autolabel stand

Use when a design claims "the service already streams, the layers above drop it" or needs the
real deployment rate, and you must settle it with HTTP evidence on the live box, not by reading code.

## 1. Reach the stack

The compose stack runs on a dedicated docker daemon; plain `docker ps` on the host sees nothing.

```bash
ssh pkrv@10.1.94.200 'cd /SSD/pkrv/autolabel && make status'
ssh pkrv@10.1.94.200 'sed -n "s/^DOCKER_HOST=//p" /SSD/pkrv/autolabel/.env | tail -1'
# -> unix:///SSD/pkrv/autolabel/run/docker.sock
ssh pkrv@10.1.94.200 'export DOCKER_HOST=unix:///SSD/pkrv/autolabel/run/docker.sock; \
  docker ps --format "{{.Names}} {{.Ports}}"; \
  docker inspect -f "{{.Name}} {{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}" \
  autolabel-mask-assistant autolabel-orchestrator'
```

From the stand host itself: db-ui `127.0.0.1:14080`, orchestrator `127.0.0.1:14000`,
mask assistant `<container-ip>:14012` (not published on any host port; reach it from the host).
Run your timing client **on the stand host** (`ssh ... 'python3 -'`) so all hops are local.

## 2. Auth and a disposable scene

```bash
curl -s -c /tmp/c -d 'username=admin&password=admin123' http://127.0.0.1:14080/login
curl -s -b /tmp/c http://127.0.0.1:14080/review-v2 | grep -o 'name="csrf-token" content="[^"]*"'
```

Every `POST/DELETE` on `/api/v2/assist/jobs` needs the session cookie + `X-CSRF-Token`.
Use a pre-existing non-final scene, e.g. `media_1cc37117f5_scene_0000` (`state=ingested`,
305 frames, 0 rows in `scene_final`), and verify afterwards that it did not move.

## 3. Ledger reads (v2 DB, port 14003)

```bash
export DOCKER_HOST=unix:///SSD/pkrv/autolabel/run/docker.sock
docker exec autolabel-postgres psql -U autolabel -d autolabel_v2 -p 14003 -c \
  "select job_id, kind, state, upstream_job_id, session_id from assist_job where client_job_key like 'critic-%'"
```

## 4. If db-ui answers 429 BRIDGE_BUSY, it is a quota leak, not load

`{"global_running":3,"jobs_running":0,"user_limit":3,...}` means three request leases are held
and none is attached to a job. `db-ui/api/v2_assist.py` acquires a mask lease on the success path
and never attaches or releases it; the TTL reaper only sees leases registered by `attach()`. Three
successful jobs wedge that labeler until db-ui restarts — and a restart is normally out of scope.
Do not restart. Use the **orchestrator assist route** instead (the gateway db-ui forwards to):

```bash
# 1) create/reuse the session (needs the extracted frames folder, shared by both containers)
POST http://127.0.0.1:14000/v1/interactive/sessions
{"chain":"v2","clip":"media_1cc37117f5_scene_0000",
 "frames_dir":"/data/cache/v2_frames/media_1cc37117f5_scene_0000",
 "width":640,"height":368,"frame_count":305,"labeler":"admin"}
# 2) dispatch (header X-Labeler-User: admin)
POST http://127.0.0.1:14000/v1/interactive/jobs
{"job_id":"job_critic_<name>","kind":"mask_propagate","chain":"v2",
 "clip":"media_1cc37117f5_scene_0000","session_id":"<sid>",
 "frames_dir":"/data/cache/v2_frames/media_1cc37117f5_scene_0000",
 "params":{"obj_id":1,"start_frame_idx":0,"end_frame_idx":304,
           "box":[576.9,214.2,616.4,241.4],"label":"AIR"}}
```

Check the frames folder first (`docker exec autolabel-db-ui ls /data/cache/v2_frames/<scene> | wc -l`);
an orchestrator restart loses `_SESSIONS`, so pass `frames_dir` and let it create a new session.
This route writes **no** `assist_job` row — list the in-memory jobs in the report instead.

## 5. Time it

Poll `GET http://<ma-ip>:14012/v1/sessions/{sid}/propagate/{up}` every 0.2 s with
`time.monotonic()` until status is done/failed/cancelled; record terminal time, `frames_done`,
`fps`, `elapsed_s`, `first_mask_s`. Report s/frame and the ETA for the sizes the design cares
about; compute the job TTL from the **on-host** rate (the A100 measured 0.152 s/frame twice on
2026-11-11, vs a 0.114 dev-box reference — a 25 % short TTL at 18 000 frames).

Also poll `GET .../frames/{i}` to prove per-frame delivery: frame 0 in ~0.1 s, then the tracking
cadence, long before the terminal 200.

## 6. What to check above the service

- orchestrator `GET /v1/interactive/jobs/{job_id}`: is `progress` set, is the advertised
  `frames_url` real (GET it), is `frames_done` only inside `result`?
- db-ui `GET /api/v2/assist/jobs/{job_id}`: is `session_id` stored, is `upstream_job_id` just the
  echo of `job_id`, is `result` refreshed or a stale dispatch snapshot?
- cancel: `DELETE /api/v2/assist/jobs/{job_id}` with CSRF, then `docker logs autolabel-orchestrator
  | grep 'DELETE /v1/interactive'` — count the upstream calls (one job cancel, or also a session
  cancel) and compare db-ui/orchestrator/service state plus whether produced frames are still
  readable on the service.

## Traps

- Inspect the wire body, not the summary: the same snapshot can ride in `result` while the
  normalised field is null, which turns "never reaches X" into a false claim.
- `docker logs` lines include the caller IP; db-ui is the container IP, your probes come from
  `10.211.0.1`, so you can tell who called the session-cancel route.
- A 429 snapshot's `user_running` is always 0 because the route calls `snapshot(kind)` without a
  user — never read it as "this labeler has no jobs"; use `jobs_running` and the code path.
- Clean up job rows? No: the ledger is the evidence. List them in the report instead.
