---
name: "inventory-http-routes-exactly"
description: "Count and inventory every HTTP route in a Flask/FastAPI service when decorators use path constants, before claiming \"N routes\" in an audit or migration plan."
metadata:
  evolvedFrom: "task-mwang7xo-vs97a7 — migration inventory audit, db-ui measured 209 route rules vs doc-recorded 152; 21 constant-path decorators hidden from literal grep."
  evolvedAt: "2026-11-10T12:55:05.904Z"
---

# Inventory HTTP routes exactly (path-constant decorators)

A route grep that only matches quoted paths silently undercounts, and the count it produces gets copied into audits and plans for weeks.

## The trap

`@app.get('/v1/x')` is found by any grep. `@app.post(TRACK_PATH)` is NOT:
`api/track_api.py:425`, `mask_bridge_api.py:1525`, `inpaint_bridge_api.py:487`,
`watermark_edit_api.py:336` all use module constants. In this repo that hid 21 of
209 route rules across 4 modules — the mask-assistant/inpaint/tracker/watermark write
paths, the most important writes in the system.

## Procedure

1. Count decorator lines (catches every file that defines routes, literal or not):
   ```bash
   grep -rE '^[[:space:]]*@[A-Za-z_][A-Za-z0-9_]*\.(get|post|put|delete|patch|route|websocket)\(' \
     --include=*.py <service-dir> --exclude-dir=tests --exclude-dir=__pycache__ | wc -l
   ```
   Do NOT use `grep -rEc ... | awk '{s+=$2}'`: `-c` prints a `0` count line per
   non-matching file, so the sum and the file count are both inflated.

2. Extract literal rules with a Python scan; require the quote right after `(` and
   also match the `f` prefix (`@app.get(f'/x/{y}')`). Count them.

3. The difference is constant-path decorators. Resolve each one:
   ```bash
   grep -nE "^\s*(CONTEXT|PROMPT|POLL|PROPAGATE|COMMIT|TRACK|COVERAGE|JOB|EDIT|UNDO)[A-Z_]*(\s*=\s*NEW|[^\n]*=)" api/*.py
   grep -nE "^[A-Z][A-Z0-9_]*\s*=\s*['\"]" api/*.py      # module-level bases
   ```
   Bases are usually `MASK_ENDPOINT + "/propagate"` chains; resolve segment by
   segment. Leave a marker (`?NAME`) for anything you cannot resolve, and say so.

4. Count registrations that are not decorators: `grep -rn 'add_url_rule'`.

5. Reconcile any number the docs already carry. Do the arithmetic out loud:
   `188 literal − 35 v2_bff − 1 v2 page = 152` explained the stale "152 routes" doc
   figure exactly — it included 6 already-migrated page routes and excluded all 21
   constant-path ones. Publishing both numbers without the reconciliation invites a
   wrong dependency plan.

6. Build the inventory table programmatically from the scan (rule, methods,
   `file:line`, surface, disposition) so no rule string is retyped. Verify:
   `grep -c '^| [0-9]' out.md` equals the scan total, and no row contains a
   placeholder marker.

## Failure it prevents

An audit and a migration plan built on a stale 152-route count that omits the
assistant write bridge; a plan that "migrates" routes that already are v2 and
never schedules the ones that matter.

Evidence: task-mwang7xo-vs97a7 (2026-11-10), reports/db-ui-dataflow/MIGRATION_INVENTORY.md §1.
