---
name: "docker-exec-without-i-drops-piped-sql"
description: "A live check reports a product defect while its fixture was never written: docker exec without -i drops piped SQL, and the check reads the empty answer as a finding."
whenToUse: "Any live check or script that writes a fixture row or runs SQL through `docker exec`/`ssh docker exec` and then judges the product from a separate connection."
metadata:
  evolvedFrom: "Session: check_assist_state_live.py on the autolabel stand reported DECORATIVE_STATE; the real cause was `docker exec` without `-i`, so the fixture row was never inserted. Fixed with source_identity + require_fixture_landed (named refusal, exit 2), red-first proven."
  evolvedAt: "2026-11-17T10:12:36.665Z"
---

# A live check that pipes SQL through `docker exec` and reports a product defect

Use when a live check writes a fixture row with `docker exec … psql` and the product then answers as if the row never existed — or when any script pipes SQL into a container.

## The trap

`docker exec` **without `-i`** does not attach stdin. The SQL you pipe in is silently discarded, the command exits 0, and nothing is written. A check that then reads the product sees no fixture — and reports the empty answer as a **product finding** ("the panel is decorative", "the state never updates"). The finding is about the probe, not the product.

```bash
# WRONG - stdin is dropped, SQL never runs, exit code still 0
docker exec app-postgres psql -U u -d db -tAc "create temp table t(x int)"

# RIGHT
docker exec -i app-postgres psql -U u -d db -tAc "create temp table t(x int)"
```

The same applies to any reader you use to verify the write: without `-i` it also returns empty, so the check "confirms" its own failure.

## Procedure

1. **Reproduce the empty answer twice** — once through the writer, once through the reader. If both are empty, suspect the transport before the product.
2. **Prove the connection identity first.** From the same `--psql` string, run:
   ```sql
   select current_database(), host(inet_server_addr()), inet_server_port();
   ```
   and compare with what the product itself uses (its container env: `POSTGRES_DB`/`V3_DB_NAME`, and the DSN it builds). Two different databases produce exactly the same false finding as dropped stdin.
3. **Make the check refuse instead of judging.** Before asking the product anything:
   - read back the fixture row through the same connection; if it is not there, exit non-zero with a named refusal (e.g. `DECORATIVE_SOURCE_MISMATCH`) and a message saying a verdict would be a finding about the check;
   - require the identity query to match the product's database.
   A gate that can be pointed at the wrong database — or silently write nothing — must not be able to answer PASS or FAIL.
4. **Red-first:** run the check with the broken connection (no `-i`, or the wrong database) and watch the refusal fire with a non-zero exit; then run it correctly and watch it pass. Quote both.
5. **After the correct run, prove the database is as you found it** — count the rows the fixture owns.

## Also worth knowing

- `ssh host "docker exec … psql …"` needs the same `-i`, and the quoting must keep the SQL on stdin.
- This class hides in every script that pipes into a container: sweep the other live checks for the same shape.
- A live check that is not in the CI gate is not protected by the gate — either wire it in or say in its header what invocation proves it.
