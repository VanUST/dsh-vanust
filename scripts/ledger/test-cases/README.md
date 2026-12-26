# Case library CLI and `make cases`

`scripts/ledger/test-cases/bin/cases.mjs` runs the same runner without a harness:

```
node scripts/ledger/test-cases/bin/cases.mjs list  [--status s] [--tag t] [--automated]
node scripts/ledger/test-cases/bin/cases.mjs run   --id <case> [--runs 1..5] [--set-baseline] [--red --control <name>]
node scripts/ledger/test-cases/bin/cases.mjs suite [--tag t] [--kind k] [--status s]
node scripts/ledger/test-cases/bin/cases.mjs gate  (--task <taskId> | --id <case>) [--implementer <preset>]
node scripts/ledger/test-cases/bin/cases.mjs audit [--json]
node scripts/ledger/test-cases/bin/cases.mjs deprecate --id <case> --reason <text> [--json]
```

`deprecate` is the retirement path from a shell: it takes the case id and a required reason, moves
the case to `deprecated` with the reason in its history, and keeps its steps. It refuses an unknown
id (`CASE_NOT_FOUND`), a missing reason (`INVALID_CASE`) and an already-retired case (`CASE_CLOSED`)
with exit 2, through the same store function the `case_deprecate` tool uses. When the workspace has a
`state/` ledger it also mirrors the retirement through the same `mirrorCase` the tool's `mirror` hook
calls, so the TEST row turns terminal and the snapshot's TEST figure drops; the output reports that
half separately, and a ledger it cannot open leaves the case retired with `board: not updated`.

`make cases` runs the suite and exits non-zero when a case is not verified (`TAG=…`/`ARGS=…`
narrow it). `make verify` stays the packaging/doc gate. The CLI reads the same acceptance rule as
the host tools, so `gate` needs the preset that did the work (`--implementer`): without it every
acceptance case is refused as `IMPLEMENTER_UNKNOWN` instead of passing because nothing was
compared. A case the suite could not bind to its recorded test bytes is printed as `SKIP` with the
code, never as `PASS`, and a case file that cannot be read makes `gate` exit 1 with the file named.

`audit` is the read-only queue of the cases that cannot prove behaviour yet, in five groups over
`docs/cases/*.json`:

- `documented` — `automated:false`: the case has no driver, only steps and a named reason.
- `unmeasured` — no runner evidence: `lastVerified` is absent or its `source` is not `runner`.
- `exit-code-only` — automated, and every stored run carried a `summaryError`: the run's only
  judgement is its exit code, so the case measured no value of its own.
- `legacy-v1` — `schemaVersion: 1`.
- `missing-surface` — a `surfaceFiles` entry or the `testPath` is not in the workspace: the case
  asserts behaviour whose files are gone. The group prints every missing path, not a title guess.

The groups answer independent questions, so one case can be listed under several of them. `audit`
prints each group's ids and count, exits 0 even when every group is full, and writes nothing: the
records belong to their authors, so the repair is theirs or a human’s, not the
reader's. `--json` prints one object (`{ ok, library, total, groups: { <name>: { count, cases } },
errors }`) in which every entry carries the reason it is in the group.
