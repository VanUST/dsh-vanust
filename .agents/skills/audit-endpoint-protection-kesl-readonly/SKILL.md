---
name: "audit-endpoint-protection-kesl-readonly"
description: "Prove read-only whether Kaspersky Endpoint Security for Linux (KESL) blocks or slows a service on a host: read components, events and correlation without root, and quantify the tax."
metadata:
  evolvedFrom: "task-mwkj6l0z-unl179 (reports/kesl-impact-2026-11-17.md on the autolabel stand): the -E query syntax retries, the root-only refusals, the rolling-buffer proof and the strings-vocabulary trick all came from this task."
  evolvedAt: "2026-11-17T10:17:30.085Z"
---

# Read-only KESL impact audit (does endpoint protection block or slow us?)

Use when an owner asks «does KESL interfere with the pipeline / what does it block?» and you may only
read, plus run the product. Everything below needs no root except the one step marked BLOCKED.

## 1. What is installed and what is actually ON (no root)

```bash
ssh HOST 'keel-control -S --app-info --json'          # (kesl-control) exit 0, no root needed
ssh HOST 'systemctl list-units --type=service --all | grep -iE "kesl|kaspersky"'
```
`--app-info` answers for every component: `running`, `Available and stopped` or
`Unavailable due to license limitation`. Also read `Policy` (locally configured vs `Kaspersky Security
Center` — a centrally managed policy can change enforcement with no local trace) and
`Backup state` — `"No objects in Backup"` is the authoritative "nothing was quarantined" line even
when the Backup list itself is root-only.

Decide the section by the component list: if Network Threat Protection / Firewall / Web Control are
`stopped`, KESL cannot be the cause of any network failure, which alone kills most "the antivirus
blocked our API call" theories.

## 2. Settings, exclusions and scan scope — BLOCKED without root

These return `Forbidden command: you do not have enough rights to execute '…'` with exit **65**:
`-T --export-settings --json`, `-T --get-app-settings`, `-S --get-statistic --files`,
`-B --query ""`, `-Q --query ""`. `sudo -n true` failing (`a password is required`) means there is no
way in without asking an administrator. Say so in the report — do not guess the exclusion list.

## 3. Events — readable WITHOUT root, but the CLI syntax is picky

The log directory `/var/log/kaspersky/kesl` is usually `drwx------ root`, and
`/var/log/kaspersky/kesl-user` is an empty world-writable dir. `journalctl -u kesl` is typically
empty. The event DB is reachable through the CLI:

```bash
# filter syntax is a single/logical expression with a quoted value; the fields are case-sensitive
kesl-control -E --query "EventType == 'ApplicationStartupAllowed'" -n 1        # prints "Showing 1 of N events"
kesl-control -E --query "Date >= '2026-01-01 00:00:00'" --json -n 30000 > /tmp/all.json
kesl-control -E --query "A == 'x' and B == 'y'" --json -n 10                   # `and` works
```
Quirks that cost retries:
- `kesl-control -E -n 100` → `Unknown command: '-n'`; `--query` must come BEFORE `-n`.
- `--query ""` swallows the next token (`Invalid value '-n' for the '-n' setting`).
- Dates need `YYYY-MM-DD HH:MM:SS` in single quotes; `>= '2026-11-01'` and ISO `T` are
  `Invalid date format`; no wildcard, no `>`, no `!=`, no `--json` without `--query`.
- `--json` must also follow `--query`.

Aggregate locally with python: count `EventType`, `DangerLevel`, `TaskName`, `Date` range, top
`FileName`/`AccessUser`. Then name the block class explicitly — `strings /opt/kaspersky/kesl/bin/kesl-control | grep -E "^ApplicationStartup" | sort -u`
gives the build's own vocabulary (`ApplicationStartupAllowed`, `…AllowedInTestMode`,
**`…Blocked`**, `…BlockedInTestMode`, `BasesApplied`, `EventLogOpen`, `TaskStateChanged`), so the report
can say "the blocking variant never occurs" instead of "we saw no errors".

**Prove the log is a rolling buffer before claiming a period:** query the same filter twice ~20 s
apart. If the total *falls* while new events arrive, oldest are evicted — report the observed window
(min/max `Date`) and state that "blocked nothing" holds only for it.

## 4. Correlate, do not just list

- Docker daemon: `journalctl -u docker -n 2000 | grep -iE "permission denied|operation not permitted|input/output error|no space left"`.
- Every container: `docker logs --since 30h C | grep -ciE "permission denied|access denied|EACCES|EPERM|input/output error|blocked by|denied"`.
- Structured app errors: `docker logs C | grep '"level": "ERROR"' | python3 -c '…parse json ts/event…'`.
- Then a ±5 s coincidence table per failure. A busy host logs an advisory `ApplicationStartupAllowed`
  roughly once a second, so time coincidence alone proves nothing: the argument must be by **class**
  (a line that allowed something cannot be a block) and by **path**. If no blocking class exists in
  the window, there is nothing to correlate with — say exactly that.

## 5. Controlled observation and the latency question

1. Record `max_event_id` from the newest event, run the real operations (a page load, a file read of
   the watched tree, a burst of small-file opens), then list events with a higher id. Report what KESL
   logged about them (usually only the process starts) and whether anything was refused.
2. Latency, warm cache, 5 runs each: a large file read from the scanned path vs `/dev/shm`, and ~2000
   small-file opens on both. **Do not attribute the small-file delta to KESL**: scanned `/SSD` (ext4)
   vs tmpfs confounds the filesystem with the scanner. Call it an upper bound unless you have an
   excluded ext4 path (root). Cold-cache measurement also needs root (drop_caches).

## 6. Report shape that survives review

Verdict line first ("does not interfere" / "interferes in these specific ways" / "cannot be
determined because …"), then: installed+components with the quoted `--app-info`; what it watches with
the root-only refusals quoted; what it blocked as a counted table with the exact block-class names;
correlation with both sides quoted; the controlled window and the latency medians with spread; and a
"what is NOT covered" section (exclusion list, policy changes, rolling-buffer horizon, cold cache).
Also report incidental risks you measured but did not cause — e.g. a 100 % full data disk, which will
produce pipeline failures that look like anything but KESL.

The failure this prevents: writing "the antivirus is not a problem" from a green pipeline, when the
evidence that would show a block (the denied-event class, the quarantine list, the exclusion list) was
never read, or reading a 20-hour rolling log as if it were the host's history.
