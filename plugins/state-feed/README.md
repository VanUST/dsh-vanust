# @cc/dsh-state-feed — L1 once, L2 by hash

One host row that puts the project state into the CONVERSATION, not into the system prompt:

- **L1** — at `agent/created` of a ROOT session whose workspace has `state/views/digest.md`, one
  user message: `digest.md`, the open tasks, `snapshot.md` when present, then a `## Pointers`
  section naming `state/views/digest.md`, `state/views/plan.md`, `state/views/coverage.json`,
  `state/views/snapshot.md` and `docs/ARCHITECTURE.md`. The architecture page and the plan view
  are pointed at, never copied, so each copy stored in the session log stays small. It is
  composed once and never edited or repeated.
- **L2** — at a turn boundary (`agent/pre-step`, `step === 1`): if the state hash differs from the
  hash the session last received, one aggregated delta (≤ 1200 bytes) with the counts, the
  open-work bullets and the open tasks. The hash covers `digest.md + board.md + snapshot.md +
  plan.yaml + the raw architecture file` and carries an architecture tag (`…<sha256>.absent`,
  `…<sha256>.empty` or the page's own tag), so an empty page and a missing one are different
  states. When the architecture changed, that one delta adds a short `## Architecture` section
  naming `docs/ARCHITECTURE.md` (no page text), because a warm session must learn the page moved
  and where to read it. A second change inside the same turn is not injected; the next turn picks
  the newest hash up.
- **Open tasks** — both messages carry one counter line with the three figures the owner named:
  `unclosed` (every task not done and not cancelled, blocked included), `active` (status
  `active`) and `agents` (the sessions the ledger records as still working, from the snapshot's
  own `active agents` line — the ledger's record, not a live probe). Below it, the titles of the
  open tasks with their status, parsed from the `board.md` table: at most twelve titles, then a
  `+N more` line; a board with no open task says `no open tasks` instead of leaving the heading
  alone. Done and cancelled tasks are not listed.
- **Child stopped** — when a delegated child stops between turns (the owner interrupts it from
  the UI, it fails, or it runs out of room), one `notice` goes to the subagent tree root,
  naming the child's model-facing name and the reason. An idle root is woken by `followup`; a
  running root receives `steer`. A completed turn, a stop the root asked for, and shutdown stay
  quiet. The harness itself notices only a *settled* activation (`notifySettlement` and
  `subagent/end`). A manual interrupt that leaves parked inbox input keeps the child resident
  (`watchLocalSettlement`: `settlementState` returns `wait`), so no harness notice is sent; the
  feed reports that case, and stays quiet when the child settles to its direct root.
- **Nothing** — a delegated worker (depth > 0, a `parentSession`, or `origin: subagent`) and a
  workspace without `state/views/digest.md` get no injection at all.
- **The server's own start** — at readiness (`appReady.onReady`, and only for the `web` surface)
  the row asks the state core to record this run: `{profileHash, plugins, pluginsSource,
  startedAt, runId, pid, host}`, where the hash and `plugins` are the launcher's measurements
  (`DSH_LOADED_PROFILE_HASH` and `DSH_LOADED_PLUGINS` from one `kit-update --profile-hash
  --json` call, the versions of the rows the profile mounts). The process does NOT ask the
  loader: at readiness it does not expose the composition. A launch outside the wrapper sends
  no source, and an old `{}` without a source is read as null, never zero plugins. The core is still the journal's only writer; the drift
  projection and the `DRIFT` line in `snapshot.md` follow from that event, so the one L2 delta
  above reports a changed comparison once. **The surface is declared, not guessed from the
  rewritten command line**: the wrapper exports `DSH_LAUNCH_SURFACE=web` on its web path, the
  booted `profileContext.name` is the next signal, and the process argv is the fallback. The
  `cmdlineArgs` service the application sees carries only `--port …`, because the harness
  consumed `web` into `--profile web` before the profile composed (D1: no start event on a live
  server, 0.1.17); selecting on that service skipped every real start.

L1 goes through `agent.inject()` at `agent/created` (not a step boundary). L2 does not: the
harness claims a step's batch before it runs the `agent/pre-step` waterfall
(`dsh-agent-loop/lib/index.js:683` then `:698`), and `inject()` queues for the *next* step
without waking the driver (`:585-587`) — so a delta injected from inside the hook could never
join the turn boundary that asked for it and stayed pending when that turn had no further step.
The delta therefore enters the step through the waterfall decision, the same seam the harness's
own `agent-instructions` participant uses (`lib/index.js:1480-1497`), and the loop appends it
to the journal as `user/message` with `source.kind: "state-feed"`
(`dsh-agent-loop/lib/index.js:873-878`) — "model-visible means logged" still holds without a
second mechanism.

The plugin never writes state itself and never parses the projections back: the start event is
written by `@cc/dsh-project-state` (the journal's one writer), and `digest.md`, `board.md` and
`snapshot.md` are produced by the same row.

## Config

`disabled: true` loads the row and delivers nothing (one-line rollback).

## Tests

`node --test plugins/state-feed/test/*.test.mjs` — L1 once, no state, worker exclusion, the
delta entering the step decision with no session write in the hook, L2 by hash, aggregation
within a turn, delta size cap with no dangling section header, the L1 composition order, and
the child-stopped notice to an idle or running root.

The child-stopped notice listens to `session/event` for the child's durable `turn/end`
(`dsh-agent-loop/lib/index.js:832-835`): a manual interrupt reaches it as `{kind: 'aborted',
reason: {kind: 'user'}}` (`subagents.interruptByUser` cancels the turn only, not the activation
— `dsh-subagent/lib/index.js:1393-1408`). The root comes from `ctx.subagents.rootOf` and the
child's name from `namesOf`; delivery uses `followup` when the root is idle (it wakes the
driver, `dsh-agent-loop/lib/index.js:579-581`) and `steer` while running, never `inject`
(which does not wake).
