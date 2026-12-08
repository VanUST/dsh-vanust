---
name: "prove-flask-guard-and-route-map-offline"
description: Settle a missing-write-guard or SSE-route claim against a GET-only auth-gated stand by executing the product's own Flask routes in-process with a fake cursor and quoting the url_map.
metadata:
  evolvedFrom: "task-mwetq025-h102cc, backend review-vs-reality of the db-ui v3 surface (2026-11-13): settled P0-5 and P0-1 by /tmp/guard_probe.py against this tree."
  evolvedAt: "2026-11-13T10:28:30.633Z"
---

# Prove a Flask guard (or the absence of a route) without a DB, a login or a restart

Use when a document claims "route X accepts a write on a finalised row" or "event channel Y does not
exist", and the only live instance you may touch answers `401 {"error":"authentication required"}`
on every `/api/*` path and forbids POST (so you cannot log in).

## Why a runtime 401 proves nothing

Flask runs `before_request` before it dispatches, and an auth decorator registered app-wide (or a
`before_request` gate) returns 401 even for a path that matches **no** rule. Check it once:
`curl -s -o /dev/null -w "%{http_code}" .../api/v3/scenes/does-not-exist` → `401`. So a 401 is not
route evidence. Use the two probes below instead.

## 1. Route map = the real registration, not a grep

Import the modules that own the routes and call their own `register()` against a bare Flask app;
then print the map. Decorator greps miss `add_url_rule`, path constants and `@app.get` aliases.

```python
import sys; sys.path.insert(0, '<service>/')          # so `from api import ...` resolves
from flask import Flask
from api import v3_ops, v3_claim, v3_assist, v3_semantics, v3_scene_queue
app = Flask(__name__); app.secret_key = 'probe'
for mod in (v3_ops, v3_claim, v3_assist, v3_semantics, v3_scene_queue):
    mod.register(app, lambda: Conn())                 # registration never touches the DB
for r in sorted(app.url_map.iter_rules(), key=str):
    print(sorted(r.methods - {'HEAD','OPTIONS'}), r, '->', r.endpoint)
```

Read the endpoint **name**, not the path: `…/events` was two different things here — an assist-job
SSE stream (`v3_assist_events`) and a JSON annotation CRUD (`v3_scene_events`). Then grep the client
for `EventSource` / `fetch(` before claiming a channel exists end to end.

## 2. Drive the real route with a fake cursor

The route only issues a handful of statements before its guard. Answer exactly those and nothing
else, so no DB, network or stand write happens:

```python
class Cur:
    def execute(self, sql, params=None): self.sql = ' '.join(sql.split())
    def fetchone(self):
        if 'FROM scene WHERE scene_id' in self.sql:             # the predicate the route itself uses
            return ('scn_probe','med_probe', STATE, 0.0, 10.0, 30.0, 300)
        return None
    def fetchall(self): return []
    def __enter__(self): return self
    def __exit__(self,*a): return False
class Conn:
    def cursor(self): return Cur()
    def commit(self): pass
    def rollback(self): pass
    def __enter__(self): return self
    def __exit__(self,*a): return False
```

Authenticate the test client the way the repo's own tests do (copy `tests/_auth.py`: set
`session['_user_id']`, `session['username']`, `session['_csrf_token']` in
`client.session_transaction()`, then send `X-CSRF-Token`). Then POST the write body and print
`status_code` + `get_json()`.

Run the **negative control** in the same script: a non-terminal state must return a *different*
named refusal (`CLAIM_REQUIRED`), otherwise a 409 tells you nothing about the guard you meant to
test. Record the exact body text — it is the evidence a reviewer can paste into a report.

## 3. Report shape

Quote: the guard function path and its callers (from your route list), the executed status + JSON,
the url_map lines, and the client grep. Say explicitly which half is *not* verified because the
stand is GET-only (e.g. the on-stand 409 body, the live row count).

## Failure this prevents

Writing "the route refuses" from reading decorators (overclaiming), or writing "the channel exists"
from a 401 on a guessed path (underclaiming). Both cost a reviewer a wasted pass over the code.
