---
name: "prove-fastapi-route-when-host-env-cannot-import-the-app"
description: "Prove a new FastAPI route exists and answers correctly when the host's fastapi/starlette cannot even construct APIRouter (TypeError: Router.__init__() got an unexpected keyword argument 'on_startup')."
metadata:
  evolvedFrom: "task-mwf1wnkb-0d8irh (Stats: source aggregate + service memory rung): orchestrator/src/edge/debug.py gained GET /debug/resources; host fastapi 0.115.7 + starlette 1.10.0 made APIRouter() raise TypeError; /tmp/venv_orch with starlette 0.41.3 proved the url_map entry and a 200 body."
  evolvedAt: "2026-11-13T14:24:10.067Z"
---

# Prove a FastAPI route when the host environment cannot import the app

## When this happens

You added a route to a FastAPI service (e.g. `orchestrator/src/edge/debug.py`) and must quote its
url_map entry and a real response body, but on the host every import fails:

    TypeError: Router.__init__() got an unexpected keyword argument 'on_startup'
      File ".../fastapi/routing.py", line 837, in __init__

The cause is a host-level version skew: `fastapi` is old (or unpinned in requirements) while
`starlette` is new (1.x removed the `on_startup`/`on_shutdown` kwargs). Even `APIRouter()` fails,
so *every* existing route test in that service fails too. Check that first:

    cd orchestrator && python3 -m pytest tests/test_debug_services_probe.py -q   # all 4 red, same TypeError
    python3 -c "import starlette; print(starlette.__version__)"                  # e.g. 1.10.0

Do not "fix" the host install and do not edit the service's requirements for this. Build a
throwaway venv with a compatible pair and prove the route there.

## Procedure

1. Build a scratch venv beside the repo (never inside it):

       python3 -m venv /tmp/venv_orch
       /tmp/venv_orch/bin/pip install -q "fastapi==0.115.7" "starlette==0.41.3" "pydantic>=2" httpx
       /tmp/venv_orch/bin/python -c "import fastapi, starlette; print(fastapi.__version__, starlette.__version__)"

2. Install the service's remaining import-time deps by iterating on the ImportError, not by
   guessing. In this repo that was `pyyaml pydantic-settings redis httpx orjson tenacity
   prometheus-client`. One loop is enough: import the module, read the missing module, install it.

3. Import ONLY the router module, not `main.py`. `main.py` builds the whole app (lifespan, DB,
   queue) and fails for reasons unrelated to your route:

       import sys; sys.path.insert(0, '.')
       from src.edge import debug          # the module you edited

4. Seed the state the handler reads, include the router in a bare app, and print both the url_map
   entry and a real body:

       import src.service_health as sh
       sh._RESOURCE_REPORTS['segmenter'] = {"ready": True, "service": "segmenter",
           "resources": {"vram": {"self_peak_bytes": 734003200}}}
       from fastapi import FastAPI
       from fastapi.testclient import TestClient
       app = FastAPI(); app.include_router(debug.router)
       print([(r.path, sorted(r.methods)) for r in app.routes if r.path == '/debug/resources'])
       print(TestClient(app).get('/debug/resources').json())

   `TestClient(app)` without `with` does not run the lifespan, so no DB/queue startup is needed.

5. Show that the real app includes that router (one grep, not a full import):

       grep -n "include_router(_edge_debug" orchestrator/src/main.py
       # 377:app.include_router(_edge_debug.router)

## What to say in the report

- Quote the url_map entry, the HTTP status and the body.
- Say plainly that the response came from the edge router in a pinned-version scratch venv
  (`/tmp/venv_orch`), not from the deployed image, and why: the host fastapi/starlette pair cannot
  construct any router, which also makes every existing orchestrator route test red for that reason
  alone (quote that pre-existing red so nobody blames your change).

## Failure this prevents

Claiming "the route exists" from reading code, or spending the timebox patching the host Python
environment. The alternative that also works — building the real image — costs a build and a
container, and still needs the same in-process call to produce a body.
