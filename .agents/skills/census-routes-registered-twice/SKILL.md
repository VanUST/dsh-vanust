---
name: "census-routes-registered-twice"
description: "When a page seems to have two owners or a fix \"proves nothing\": census paths registered twice in one Flask app, name the winner Flask actually serves, and prove the loser is dead by comparing a decorator scan with the live url_map."
whenToUse: "Use before editing any route handler whose behaviour does not reach the page, and whenever an audit asks \"is this path registered more than once?\" A path registered twice is invisible in per-file review and a code citation cannot tell which one answers."
metadata:
  evolvedFrom: "task-mwkrlkj6-vgdz44 (2026-11-17): duplicate /profile in db-ui/web/accounts.py shadowed by db-ui/web/app.py:654; url_map 2 rules -> 1; census of 279 live rules found no other same-path+same-method duplicate."
  evolvedAt: "2026-11-17T14:17:01.343Z"
---

# Census routes registered twice and name the winner

A path registered twice with the same method is DEAD CODE on the second rule: Flask walks
`url_map` in registration order and answers the first match. Nothing warns. A per-file
review sees two healthy handlers; the next reader edits the dead one and "proves" a change
no request can see.

## 1. Get the live map from the product, not from a grep

Import the app exactly as the server does and list the rules in order:

```bash
docker exec <app-container> python3 -c "
from web.app import app
rules=list(app.url_map.iter_rules())
prof=[r for r in rules if str(r)=='/profile']
print('total:', len(rules), '| matching:', len(prof))
for r in prof:
    fn=app.view_functions[r.endpoint]
    print(sorted(r.methods-{'HEAD','OPTIONS'}), str(r), '->', r.endpoint, '|', fn.__module__+'.'+fn.__name__)
print('winner:', app.url_map.bind('localhost').match('/profile', method='GET'))
"
```

`iter_rules()` preserves registration order; `bind(...).match()` is the URL matcher the
app itself uses, so it names the winner. `view_functions[endpoint].__module__` names the
file that owns the shadowed handler. Registration never touches the DB: the import may log
bootstrap lines, but no request is served.

## 2. Census the class, do not stop at the one you found

A decorator scan over EVERY directory that registers into the app (not just `web/`/`api/`
— `core/`, `infra/` and blueprints register too) gives the intent; the live map gives the
truth. Resolve `@app.route(CONST)` / `@app.get(BASE + '/x')` by evaluating module-level
string constants to a fixpoint, and honour `methods=[...]` (a bare `@app.route(p)` is GET
only — do not assume all methods or every pair looks duplicated).

Group rules by `(path, method)`; a group of 2+ is a shadowed registration. Group by path
alone and report it too, but call the disjoint-method groups what they are: normal
GET/POST/DELETE splits where both rules run, so no one "wins".

Reconcile the two sources and state it:
- `static pairs - live pairs == empty` proves no decorator is dead on arrival.
- `live pairs - static pairs` should contain only framework routes (Flask's
  `/static/<path:filename>`) and routes you could not resolve; name them.

## 3. Re-read before believing a count

A shared working tree moves under you: another agent's edit changed the route set between
two imports in this session (277 -> 279 rules, one rule appearing twice mid-loop). Freeze
the map to JSON (`open('/tmp/live_rules.json','w').write(json.dumps(...))`) and take the
census from that file, not from a second live import.

## 4. Deleting the loser

Delete the shadowed route AND what exists only to feed it, then leave a pointer where it
was, so the next reader cannot re-add it. Before deleting, check what the loser passed
that the winner does not: if the template never reads those variables (grep the template
for each), that context was ALREADY dead and the deletion regresses nothing. Say so in the
report instead of "fixing" the winner.

Prove the deletion with the same step-1 command: matching rules = 1, and the endpoint name
that remains. Quote it.

## Failure this prevents

A page's second handler computes statistics, passes a `stats_failed` flag, and never runs —
while the first handler renders the page without that context, so a failed read shows the
markup's initial zeros. Both defects look like one, and a reviewer who edits the dead
handler proves a change nobody sees. Evidence: task-mwkrlkj6-vgdz44, 2026-11-17
(`db-ui/web/accounts.py` `/profile` shadowed by `db-ui/web/app.py`; url_map before 2 rules,
after 1).
