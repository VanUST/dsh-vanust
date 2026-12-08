---
name: "deploy-dbui-to-cnn-dedicated-daemon"
description: "Deploy a db-ui/compose change to the live A100 stack (ssh cnn, dedicated docker daemon, /SSD tree, rsync + compose rebuild) and prove it over HTTP and in a real browser."
metadata:
  evolvedFrom: "task-mwaj53ov-khi6b2, commit e457990e, deployed 2026-11-10"
  evolvedAt: "2026-11-10T10:16:15.519Z"
---

# Deploy a db-ui change to the cnn (A100) stack and prove it in a browser

## When to use
A db-ui (or compose-adjacent) change must reach the LIVE stack at http://10.1.94.200:14080 (ssh host `cnn`) and be verified there — not just locally. The stack does NOT use the default docker socket and the tree has no git.

## Facts you must not assume
- The stack runs on a DEDICATED docker daemon: `DOCKER_HOST=unix:///SSD/pkrv/autolabel/run/docker.sock` (systemd `docker-autolabel.service`). The default socket shows no autolabel containers and will make you think nothing is deployed.
- Deploy tree: `/SSD/pkrv/autolabel` (NOT `.../repo`; the DEPLOYMENT_A100.md sketch is aspirational). It is rsync-delivered, no `.git`.
- Compose invocation (matches the running containers):
  `cd /SSD/pkrv/autolabel && docker compose --env-file data/config/compose.env -f docker-compose.yaml -f docker-compose.override.yml -f deploy/docker-compose.a100.yml -f deploy/docker-compose.dbui-v2.yml <cmd>`
- The v2 profile (`deploy/docker-compose.dbui-v2.yml`) sets `V2_DB_NAME=autolabel_v2`, `V2_STORE_ROOT=/data/objects`, keeps `WEB_APP_DB_NAME=web_app_db` for auth, and pins image `autolabel/db-ui:v2.0.0`.
- `/SSD` is ~100% full (tens of GB free). Rebuilds are small; never prune/index others' images.
- ssh prints `bind ... Address already in use` port-forward noise; add `-o ClearAllForwardings=yes` to silence it (the command still runs).

## Procedure
1. Locally commit the change on the branch. Deploy only files whose DEPLOYED version equals your `HEAD^` version: for each target `sha256sum` locally (`git show HEAD^:path | sha256sum`) and on cnn; if they match, rsync is safe (it will not revert deployed-only edits).
2. `rsync -az --relative <changed files> cnn:/SSD/pkrv/autolabel/` from the repo root; re-hash and compare.
3. Rebuild and restart (long build → run it as a background job, then poll):
   `ssh cnn 'cd /SSD/pkrv/autolabel && DOCKER_HOST=unix:///SSD/pkrv/autolabel/run/docker.sock docker compose --env-file data/config/compose.env -f docker-compose.yaml -f docker-compose.override.yml -f deploy/docker-compose.a100.yml -f deploy/docker-compose.dbui-v2.yml build db-ui'`
   then `... up -d db-ui` (postgres is a dependency; compose waits for it).
4. Wait for `Up (healthy)`: `DOCKER_HOST=... docker ps --filter name=autolabel-db-ui --format '{{.Status}}'`.
5. HTTP proof (no browser needed yet):
   - `curl -s -o /dev/null -w '%{http_code} %{redirect_url}' http://10.1.94.200:14080/` → 302 to the new entry point.
   - unauth new page → 302 `/login?next=...`.
   - login with curl: GET /login (form has only username/password, NO csrf hidden input), then `POST /login -d 'username=admin&password=admin123'` with `-c/-b cookiejar`; then GET the new page (200) and the API it uses.
   - legacy routes still 200 (fallback).
6. Browser proof with Playwright MCP: `browser_navigate` the base URL (expect the redirect in Page URL), `browser_snapshot`, click the produced link (`browser_click` takes `target: <ref>`; refs are snapshot-scoped and expire after a screenshot, so snapshot again), `browser_snapshot` the destination, `browser_take_screenshot` both pages (absolute paths under `reports/`).
7. Inspect the running image to prove the bytes are deployed: `docker exec autolabel-db-ui sh -c 'ls -l /app/web/<new files>; grep -c <marker> /app/web/app.py'`.

## Failure it prevents
Deploying into the wrong tree/socket (nothing changes), overwriting deployed-only edits with a stale workspace file, declaring success from a local test while the base URL still serves the legacy page, and screenshot/click failures from stale accessibility refs.

## Evidence
task-mwaj53ov-khi6b2 (2026-11-10): commit e457990e, image rebuilt, `/` → 302 /review-v2, browser landed on /review-v2 and opened /labeling/media_1cc37117f5/editor-v2 (reports/t5b-review-v2.png, reports/t5b-editor-v2.png).
