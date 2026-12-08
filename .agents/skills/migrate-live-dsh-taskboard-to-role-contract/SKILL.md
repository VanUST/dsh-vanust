---
name: "migrate-live-dsh-taskboard-to-role-contract"
description: "Repair a live DSH workspace taskboard whose role rows predate the (role,preset) contract: split an ambiguous label, mark preset-less rows legacy, settle stale active tasks - with a backup, a CAS write, idempotency proof, and no history loss."
metadata:
  evolvedFrom: "task-mwc5e85w-e52p1d (autolabel_pipeline role/catalog/state contract, 2026-11-11): revision 1936->1937 migration, 225 tasks preserved, 13->12 agents, plus the :3081 boot trap and the case_verify worktree red-first."
  evolvedAt: "2026-11-11T13:35:28.575Z"
---

# Migrate a live DSH taskboard to the (role, preset) contract

Use when a workspace's `.dsh/taskboard.json` carries role rows from before role presets (no
`preset`), the same label with two presets (`AUDIT [reviewer]` + `AUDIT [critic]`), or `active`
tasks whose child sessions are gone. Proven on `~/tasks/autolabel_pipeline` (225 tasks, 12 role
rows, revision 1936 -> 1937) on 2026-11-11.

## 1. Read the board, do not edit it by hand

```bash
node -e "const b=JSON.parse(require('fs').readFileSync(process.env.BOARD,'utf8'));
console.log('rev',b.revision,'tasks',b.tasks.length,'agents',b.agents.length);
for (const a of b.agents) console.log(a.role, a.preset ?? '(none)', a.status);
console.log(JSON.stringify(b.tasks.reduce((c,t)=>(c[t.status]=(c[t.status]||0)+1,c),{})))"
```

`BOARD=<workspace>/.dsh/taskboard.json`. Record the status counts: they are the before/after
proof that nothing was lost.

The board may be LIVE. Never write it with an editor: another agent's plugin process calls
`read -> mutate -> atomic write` on every turn, so a hand edit can be silently replaced.

## 2. Know what the contract says before you fix the data

- A role is `(name, preset)`. `registerAgent` refuses a second preset under a name that already
  has one (`preset_conflict`, row untouched); `force: true` is the recorded re-composition.
- A row with NO preset is `legacy`: history, never a reuse target.
- `childEnded` with a failing `stopReason` (`error`, `aborted`, `interrupted`, `cancelled`,
  `timeout`, `failed`) must BLOCK the task, not send it to `review`. `review` means "finished".
- Only a row whose every `children[]` entry is settled may be reconciled. A child with no
  `children[]` entry may still be running - leave it and count it as `unknown`.

## 3. Run the shipped migration, dry first

```bash
node scripts/taskboard-migrate.mjs --board <workspace>/.dsh/taskboard.json          # dry run
node scripts/taskboard-migrate.mjs --board <workspace>/.dsh/taskboard.json --apply  # backup + write
```

It prints one JSON object: `{before, after, actions, reconcile}`. Read the counts, not the exit
code alone. Exit 2 = the board moved under the run (`board_changed`); nothing was written - just
run it again. Exit 1 = bad invocation or unreadable board.

The script copies the board to `<board dir>/backups/taskboard-<stamp>-r<rev>.json`, then
writes only if the revision AND bytes are unchanged since its own read (CAS), through a
temp-file rename. Keep that backup path in the report.

## 4. Prove idempotency and no history loss

```bash
node scripts/taskboard-migrate.mjs --board <workspace>/.dsh/taskboard.json | head -c 200   # changed:false
```

Then diff the backup against the migrated board: every task id present, `done`/`cancelled`
counts unchanged, no `result.summary` changed, and the only new timeline entries are the
`role_split` notes the migration added. Anything else is history loss - restore the backup.

## 5. Prove the code contract, not just the data

`node scripts/taskboard-role-proof.mjs` drives the real `createService` + the orchestrator's
exported helpers on a disposable board: preset conflict, legacy refusal, one catalog line per
pair, error -> blocked, reconcile settles stale rows and skips live ones. 15 checks.

For the red-first half of a `case_record`/`case_verify`, the library requires
`redFirst.command === runCommand`. Produce it with the SAME command in a checkout of the
pre-fix commit:

```bash
git worktree add --detach /tmp/pre-fix HEAD
cp scripts/taskboard-role-proof.mjs /tmp/pre-fix/scripts/
ln -sfn "$PWD/node_modules" /tmp/pre-fix/node_modules
(cd /tmp/pre-fix && node scripts/taskboard-role-proof.mjs); echo "red exit $?"   # expect 1
node scripts/taskboard-role-proof.mjs; echo "green exit $?"                      # expect 0
git worktree remove /tmp/pre-fix --force
```

Guard `typeof svc.reconcile === 'function'` in the proof, or a pre-fix run dies with
`TypeError` instead of printing its FAIL lines.

## 6. Second-server proof (never touch the running :3080)

`node $(which dsh)` FAILS on this machine: `which dsh` is the kit's `#!/bin/sh` wrapper, and
Node reports `SyntaxError: Invalid or unexpected token`. Boot the package entry point instead:

```bash
DSH_HOME=$HOME/.npm/dsh nohup /home/iustimov/.npm/node/bin/node \
  /home/iustimov/.npm/node/lib/node_modules/@deepseek-ai/dsh/lib/bin.js \
  --profile web --patch /tmp/overlay.yml --port 3081 --no-open > /tmp/dsh-3081.log 2>&1 &
grep -o 'http://127.0.0.1:3081/?token=[A-Za-z0-9_-]*' /tmp/dsh-3081.log
```

The overlay must `disabled: true` the installed `taskboard`/`orchestrator` rows and insert the
scratch copies (see the `dsh-second-server-plugin-proof` skill for the extraction + the
`@deepseek-ai/dsh-tools` symlink). The Tasks panel on :3081 then reads the migrated board for
real - `WORKSPACE ROLES` and the task count are the visible evidence, and a board that still has
no `legacy` flag on old rows means the migration did not land.

## 7. Leave the tree honest

- `make verify` after any `plugins/*` edit: `tarball:matches-source` compares the packed tarball
  against the source, so `node scripts/pack-plugin.mjs --dir plugins/<name>` is mandatory - and
  repack again after touching that plugin's README.
- If `make verify` fails on a plugin you did not touch, another agent is mid-edit in the shared
  tree: report the failing row, do not repack their plugin.
- A case whose `surfaceFiles` include a plugin `.mjs` goes `stale` the moment you edit it again:
  re-run `case_verify` after the LAST edit.
