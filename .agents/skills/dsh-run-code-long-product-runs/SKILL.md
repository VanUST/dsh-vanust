---
name: "dsh-run-code-long-product-runs"
description: "Run a multi-minute product/benchmark CLI from DSH without losing it to the 120 s run_code deadline: start it with bash run_in_background, poll with job_output, and keep run.log for exit-code evidence."
metadata:
  evolvedFrom: "task-mw9dyo6p-yy5y5y (first-wave review): a math-full gate redirected to /tmp/review from a background bash job was unreadable from later bash calls; the gate had to be killed and restarted after ~3 min."
  evolvedAt: "2026-11-09T15:52:16.054Z"
---

# Run a long product/benchmark CLI from DSH

Use when a real product run (baseline, benchmark, full-dataset evaluation) takes
longer than ~60-90 s. The run_code program itself has a fixed ~120 s execution
deadline; a foreground product run is killed mid-way and writes nothing, even
if the tool call passed a larger timeoutMs.

## Procedure

1. Start the run as a managed background job and log everything:

    tools.bash({
      description: "Run full baseline",
      command: "cd <repo> && PYTHONPATH=src python3 tools/.../run.py --args ... > reports/<wp>/run.log 2>&1; echo EXIT=$?",
      run_in_background: true
    })

2. Keep working on independent steps. Do NOT wait with
   job_output({wait:true, timeout_ms: >120000}) inside run_code: the wait itself
   hits the 120 s program deadline and the tool call errors out.
3. Poll with short job_output calls, or a foreground
   bash("sleep 90; ps ...; ls -la outputs") (keep it under ~110 s), then
   job_output again.
4. When finished, read the job result: it contains "EXIT=0" (or the nonzero
   code) from the shell. Quote the tail of the log file and the exit code as
   evidence. Check that the expected artifacts exist and are non-empty.

## Trap: /tmp is per bash call, not shared

Each bash invocation runs in its own sandbox. A background job that writes its
log to `/tmp/<dir>/run.log` creates it in the JOB's namespace; a later bash call
sees neither the directory nor the file (`ls: cannot access '/tmp/<dir>'`), and
job_output shows nothing because stdout was redirected. Either:

- write the log INSIDE the workspace (`reports/<wp>/run.log`, gitignored), or
- leave stdout unredirected so job_output captures the stream and append
  `; echo GATE_EXIT=$?` for the exit code.

Do not run a second copy of the gate before checking this: the restart burns the
whole wall time. This cost one killed-and-restarted 5-minute gate in the
first-wave review (task-mw9dyo6p-yy5y5y).

## Second trap: argparse defaults and global

If a CLI script does

    ROOT = "data/..."
    def main():
        parser.add_argument("--root", default=ROOT)
        ...
        global ROOT
        ROOT = args.root

Python raises SyntaxError: name 'ROOT' is used prior to global declaration.
Put "global ROOT" first in main(), before the argparse setup, and keep a single
assignment. This cost three edit/rerun cycles in the WP4 baseline.

## Failure this prevents

The WP4 VPAIR SIFT/ORB baseline takes ~5 min (298 s). Two foreground run_code
attempts were killed at the 120 s deadline with an empty run.log and no
artifacts. The background job completed with EXIT=0 and produced
reports/wp4/b1_metrics.json, per_query.jsonl, panels and sheets.
