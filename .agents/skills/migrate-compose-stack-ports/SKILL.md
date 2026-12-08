---
name: "migrate-compose-stack-ports"
description: "Move a multi-service compose stack off default/system ports with exact-string edits, and prove it with compose config."
whenToUse: "A task says move every pipeline/listener port to a new range, or ban 8000/8080/8501/5432 across a repo with compose, Dockerfiles and service configs."
metadata:
  evolvedFrom: "autolabel_pipeline task-mw4tl7j6-rhf1xe (CONFIG specialist), 145 files migrated to 14000+"
  evolvedAt: "2026-11-06T10:26:11.793Z"
---

# Move a whole compose stack off default/system ports

Use when a task says "move every port to range X" or "stop using 8000/8080/5432" in a multi-service repo.

## 1. Build the inventory before editing

```
rg -c -e '\b(8000|8001|8080|8501|5432)\b' --glob '!.git/**' --glob '!data/**' \
   --glob '!**/node_modules/**' --glob '!**/__pycache__/**' . | sort -t: -k2 -rn
```

Then print every hit with its line so each replacement is deliberate:

```python
import re, glob
pat = re.compile(r'\b(8000|8080|5432)\b')
for f in files:
    for i, l in enumerate(open(f, errors='replace').read().split('\n'), 1):
        if pat.search(l): print('%s:%d:%s' % (f, i, l))
```

Classify each hit: listener port, URL, healthcheck, EXPOSE/CMD, **or a non-port literal**. Fetch `8000` as a timeout in ms and `8000` as a character limit are NOT ports; renaming them breaks behaviour silently.

## 2. Write the mapping down once

Create one doc (e.g. `docs/PORTS.md`) with the internal table, the host-published table and the change procedure. Every later edit cites it.

## 3. Apply with exact-string rules, per-file all-or-nothing

Use a rules file (`file<TAB>old<TAB>new`) and an applier that:

* replaces `\\n` in the pattern with a real newline (so multi-line YAML blocks only have to be right once),
* counts matches and **fails the whole file when any rule misses** (a partially applied service block is worse than an untouched one),
* prints the replacement count per file so a silent `0` is visible.

Never `sed -i 's/8080/14001/g'` across a repo: the same number is a different service in different files (`db-ui:8080` vs `local-ingest:8080`).

## 4. The four traps that cost a retry

1. **`.env` is read by `docker compose config` automatically.** Migrating only the compose file leaves the old numbers in the resolved config (the owner's `.env` usually has `POSTGRES_PORT`, `*_HOST_PORT`, UI ports). Migrate `.env` and `.env.example` too.
2. **Postgres needs two edits, not one.** `command: ["postgres", "-c", "port=14003"]` alone leaves the healthcheck probing the default: also `pg_isready -U <user> -d <db> -p 14003`. Otherwise the container never reports healthy and every `depends_on: service_healthy` blocks.
3. **Two services on one image need a `command:` override.** A service that shares another's image (e.g. `tagger-relabel` using `autolabel/tagger`) inherits its CMD's hardcoded `--port`, so it binds the same number. Override `command: ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "14007"]` in compose.
4. **A shared `expose:`/`ports:` entry can be the only port a service has.** Check for multi-listener services (mask-assistant, inpainter) before reserving a "secondary" port; if their Dockerfile CMD has one `--port`, there is no second listener and the extra number stays unused - say so explicitly instead of inventing one.

## 5. Prove it

```
docker compose -f docker-compose.yaml config --quiet; echo PROD=$?
docker compose -f deploy/docker-compose.qa.yml --env-file deploy/qa.env config --quiet; echo QA=$?
```

Both must print `=0` *after* the `.env` edits, and the QA stack's Postgres port must equal the production one (it usually joins the same server). Then grep again and account for every remaining literal: timeouts, character limits, historical measurement docs (do not rewrite measured tables - they record what was measured) and self-consistent test fixtures. Name each one in the report.

Finally load the app config in-process (`python -c 'Config.from_yaml_and_env()'`) and print the resolved service URLs - it catches a default that compose overrides but a code path does not.
