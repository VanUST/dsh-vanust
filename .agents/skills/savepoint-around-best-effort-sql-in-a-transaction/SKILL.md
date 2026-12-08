---
name: "savepoint-around-best-effort-sql-in-a-transaction"
description: "Diagnose a write that answers 200 but leaves no row: a caught SQL error aborts the whole PostgreSQL transaction — fix with SAVEPOINT, hunt the class by AST, and check the jsonb column behind it."
whenToUse: "A write reports success but the row is missing; an audit table is empty despite activity; or you are about to add a try/except around SQL inside a function that commits."
metadata:
  evolvedFrom: "task-mwjjid2d-p1bapx + task-mwjjr1ld-w6fusw (db-ui vocabulary: a reviewer's tag add answered 201 and the read did not contain it; 19 AST sites, 3 real losses, admin_audit.detail jsonb rejected prose, audit rows absent then present)"
  evolvedAt: "2026-11-16T17:40:52.910Z"
---

# A "best effort" write that silently cancels your real write

## When to use it

The moment any code contains this shape:

```python
try:
    cur.execute("INSERT INTO admin_audit ...")
except Exception:
    pass            # or logging.warning(...)
cur.execute("INSERT INTO tag_value ...")
conn.commit()
```

…in PostgreSQL the whole edit does not happen, and every layer reports success. Reach for this skill when a write "answers 200/201 but the row is not there", when an audit table is mysteriously empty, or before shipping any `try/except` around SQL inside a function that also commits.

## The rule

**In PostgreSQL an error aborts the entire transaction.** Catching the exception in Python does not undo that: every later statement in the same transaction fails with `current transaction is aborted, commands ignored until end of transaction block`, and the `commit()` at the end commits nothing. The exception handler swallows the *only* signal that something went wrong.

A `SAVEPOINT` is the only per-statement isolation:

```python
cur.execute("SAVEPOINT audit_best_effort")
try:
    cur.execute("INSERT INTO admin_audit (action, detail) VALUES (%s, %s)", (action, json.dumps(detail)))
    cur.execute("RELEASE SAVEPOINT audit_best_effort")
except Exception as exc:
    cur.execute("ROLLBACK TO SAVEPOINT audit_best_effort")   # the transaction stays usable
    log.warning("audit row lost: %s", exc)
```

`ROLLBACK TO SAVEPOINT` restores the transaction to a usable state; the following statements and the final commit proceed. Do not skip the `ROLLBACK TO` and do not use `RELEASE` in the handler.

## How to find every site (AST, not grep)

grep cannot see "inside a transaction". Walk the tree:

```python
import ast
for path in ...:
    tree = ast.parse(path.read_text())
    for fn in [n for n in ast.walk(tree) if isinstance(n, ast.FunctionDef)]:
        if not calls_commit(fn):
            continue
        for t in [n for n in ast.walk(fn) if isinstance(n, ast.Try)]:
            if any(isinstance(c, ast.Call) and getattr(c.func, "attr", "") == "execute"
                   for c in ast.walk(t)):
                report(path, fn.lineno, t.lineno)
```

Measure in this repo (2026-11-16): 19 sites, **3 real losses**, 16 safe. "Safe" means: own connection, explicit `rollback()` before continuing, bare `raise`, or one connection per loop iteration — classify each and keep the classification in an allowlist with a reason, because a gate that fires on safe code gets deleted by the first person it annoys.

## The second trap that hides behind the first

The swallowed error is often a *type* error, not a missing table:

- `admin_audit.detail` is **jsonb**; passing a plain string raises `Token "probe" is invalid. CONTEXT: JSON data`.
- The savepoint rolled back, the visible edit committed, and **the audit row was silently absent for months** while five other call sites passed `json.dumps` correctly.

So when you fix the savepoint, also read what the failed statement was inserting. A savepoint that hides a permanent type error turns a loud failure into a silent gap. Prefer: savepoint + a log line carrying the real exception text.

## Proof that counts (do not accept "compile is clean")

1. Query the row, not the code: `select ... from admin_audit where action='x'` → **before: none**, **after: the row**.
2. Force the failure deliberately (prose into the jsonb column) and show the real write still commits while the audit row is absent and logged.
3. For the counter case (a GC/ops counter rolled back with a failed audit): show the counter increments and the audit is missing — one diagnostic gap, not a data gap.
4. Make the gate able to go red: reintroduce the shape in a `/tmp` copy and quote `FAIL ... file:line` plus the exit code; show it stays silent on two known-safe shapes.

## Do not

- Do not conclude "the API is broken" before checking: the shared dev tree may be mid-edit by another agent, and a syntax error in one shared module makes every write answer 500. `python3 -m py_compile /app/<file>.py` inside the container first.
- Do not convert a swallowed exception into a silent one; the log line with `%s, exc` is the difference between a diagnosable gap and a mystery.
