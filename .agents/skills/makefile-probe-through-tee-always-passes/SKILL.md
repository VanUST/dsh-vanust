---
name: "makefile-probe-through-tee-always-passes"
description: "A gate in a Makefile reports PASS while listing violations: the probe runs behind `| tee`, so the guard tests tee's status, not the probe's."
whenToUse: "Any shell or Makefile gate whose check is piped to tee/logger, and whose verdict is a separate echo line."
metadata:
  evolvedFrom: "Session: autolabel stand `make verify-stand` printed 6 configuration violations and `FAIL 6` then `verify-stand: PASS`; mechanism was `probe | tee -a journal || exit` with no pipefail, so the guard tested tee. Fixed by capturing each probe's exit code and deriving the verdict; red-first on the same violations, FAIL exit 2."
  evolvedAt: "2026-11-17T11:23:17.479Z"
---

# A gate probe piped through `tee` can never fail

Use when a Makefile (or any shell gate) runs a check as `script | tee log || fail`, and you are about to trust its verdict.

## The trap

A pipeline's exit status is the **last** command's. `script | tee log` therefore exits with `tee`'s status — always 0 — no matter what the script did.

```bash
bash -c 'false | tee /dev/null || echo "GUARD FIRED"'      # prints NOTHING
bash -c 'set -o pipefail; false | tee /dev/null || echo "GUARD FIRED"'   # prints GUARD FIRED
```

The guard after the pipe never fires, and a following `@echo "PASS"` prints unconditionally. The result: a gate that lists violations and then says PASS — the most expensive kind of check, because it silences the defect it was built to catch.

## Procedure

1. **Reproduce the mechanism in one line** before touching anything: run the pipe form and the `pipefail` form side by side and quote both, as above. Do not guess whether `SHELL`/`.SHELLFLAGS` already set pipefail — check.
2. **Never trust a verdict line that is not computed.** In the target: capture each probe's exit code into a variable, print it (`VERDICT 1/3 …: OK (exit 0)` / `FAILED (exit N)`), and compute the final line from those variables. If the last line is an `@echo` that is not derived from the codes, it is decoration.
3. **Red-first with the real state**: you usually already have a host producing violations. Quote the same command with the new behaviour — violations listed, `FAIL`, non-zero exit — then a clean run with `PASS` and exit 0. If a clean run is impossible because the host genuinely is non-conformant, say so and exercise the PASS branch with the codes stubbed; never fake a pass by fixing the host first.
4. **Make skipping explicit**: if a caller may ignore a class of violations, let them declare it and downgrade the verdict to `PARTIAL — the host is NOT verified: <list>`, exit 0. PARTIAL must never be printable as PASS.
5. **Fail closed on absence**: a host with no running project must answer `CANNOT RUN` and exit non-zero, not PASS over probes that never ran.

## Also worth knowing

- `SHELL := /usr/bin/bash` does not imply `pipefail`; neither does `.SHELLFLAGS` unless someone set it.
- The same shape hides in CI steps: `pytest | tee out.log` and the step reports success.
- A probe that is itself honest (`exit 1` on violations) is worth nothing behind a broken pipe — check the pipe before blaming the probe.
