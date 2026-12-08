---
name: "prove-db-ui-change-on-local-dev-container"
description: "Prove a change to db-ui on the local dev container: settle mount-vs-copy with an md5 of the served file, then prove the write, the release and the named refusal across two identities."
metadata:
  evolvedFrom: "Corrected 2026-11-16 after two children gave opposite answers about the same dev stack: the CONFIG session concluded \"no mount\" from an empty .dev-data/web_ui and used docker cp; the UX/UI session then showed `docker exec md5sum /app/web/static/media_flow.js` equals the repo file, i.e. the tree IS mounted at /app. A skill that tells the next agent to docker cp when the tree is mounted wastes a cycle and, worse, can make them doubt a working edit."
  evolvedAt: "2026-11-16T16:52:38.809Z"
---

# Prove a db-ui change on the local dev container

Use when a change to `db-ui/` (Python, static JS/CSS, or templates) must be proven against the local dev stack — and especially when the change appears to have no effect after a restart.

## 0. Settle the question with a hash, never with a guess

Whether the container sees your edits is decided by comparing bytes, not by inspecting `.dev-data/` or guessing from `workdir`:

```bash
md5sum db-ui/web/static/<file>.js
docker exec autolabel-dev-db-ui md5sum /app/web/static/<file>.js
```

- **Equal** → the tree IS mounted (this stack mounts it at `/app`); `docker restart autolabel-dev-db-ui` is enough, and you still prove it by fetching the asset:
  ```bash
  curl -s '127.0.0.1:14084/static/<file>.js?v=<bumped>' | grep -c '<a string only in your new file>'
  ```
- **Different** → no mount for that path; install explicitly and restart:
  ```bash
  docker cp db-ui/web/static/<file>.js autolabel-dev-db-ui:/app/web/static/<file>.js
  docker cp db-ui/api/<file>.py       autolabel-dev-db-ui:/app/api/<file>.py
  docker restart autolabel-dev-db-ui
  ```

Two different reports once said "not mounted" and "mounted" about the same stack. The empty `.dev-data/web_ui` directory proves nothing — the mount is at `/app`. **Always hash.**

## 1. What each kind of file needs

- **Python**: a restart (above), then re-run the request.
- **Jinja templates**: cached in the container process — restart; bump nothing, but if the container had no mount, `docker cp` the template too.
- **CSS/JS**: bump the `?v=` query so an open browser refetches.

## 2. Log in and get a CSRF token

```bash
curl -s -c /tmp/c.txt -X POST 127.0.0.1:14084/api/login \
  -H 'Content-Type: application/json' -d '{"username":"admin","password":"admin123"}'
TOKEN=$(curl -s -b /tmp/c.txt 127.0.0.1:14084/ | grep -o 'name="csrf-token" content="[^"]*"' | cut -d'"' -f4)
curl -s -b /tmp/c.txt -H "X-CSRF-Token: $TOKEN" '127.0.0.1:14084/api/v3/scenes?limit=5'
```

## 3. Prove a write, and prove the refusal beside it

A write path is not proven by the happy case alone. For a claim/release style route quote all three:

1. take `201` with a token,
2. give back `200 {ok:true, …}`,
3. take again `201` with a NEW token.

Then the refusals: **no token**, **stale token**, and **a scene held by another user** must each answer a **named** code with a Russian `message` — never a bare 404, never a silent `200`.

Workspace rule: a refusal names its cause; a removed capability names its replacement.

## 4. Traps paid for on this workspace

- **A 404 on a write route may be the CALLER's fault.** Dump the RUNNING app's `url_map` and grep the exact path before assuming a route is missing. A button calling the admin route (`…/claim/force-release`) instead of the self-service one (`DELETE …/claim`) looks identical from the browser.
- **A module header can promise a route nobody wrote.** When a docstring and the url_map disagree, the url_map wins; correct the docstring with a dated line.
- **One capability, one spelling.** Do not add a second URL just because the page calls one that was never registered — fix the caller.
- **A claim is exclusive**: a scene held by another reviewer is invisible in the queue and must refuse to open. Verify with TWO identities, not one.
- **Do not leave claims open.** Opening `/workbench-v3` auto-claims a scene for 30 minutes; release it or the next child sees «в работе».

## 5. Evidence to quote

The md5 comparison (or the `docker cp` plus the served-file grep), the three write calls with statuses and tokens, the named refusals with codes and messages, and — when a page action is the subject — the browser line: `console errors: []`, the state before and after.
