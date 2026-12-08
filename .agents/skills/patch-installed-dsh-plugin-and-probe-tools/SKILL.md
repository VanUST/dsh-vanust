---
name: "patch-installed-dsh-plugin-and-probe-tools"
description: "Patch a third-party DSH plugin installed outside the kit, deterministically, and prove its tools with a fake harness context instead of restarting the live server."
metadata:
  evolvedFrom: "task-mwesykjl-raw3t1, 2026-11-13: hindsight 0.8.7 subagent tools, scripts/hindsight-subagent-tools.mjs + kit-update convergence, case hindsight-works-in-subagents"
  evolvedAt: "2026-11-13T10:28:17.256Z"
---

# Patch an installed third-party DSH plugin and prove its tools still work

Use when a plugin installed OUTSIDE the kit (`file:///home/<u>/.<vendor>/dist/dsh.js`, a home-layer
row) misbehaves, the latest published version still has the bug, and you may not restart the live
server. Proven 2026-11-13 on `@vectorize-io/hindsight-coding-agents` 0.8.7 (its `hindsight_*` tools
answered "Hindsight memory is disabled for this workspace." to every subagent).

## 1. Reproduce the bug from the SURFACE, not from the docs

A host-mounted plugin's tools are offered to every agent, so a *delegated child* can call one and
report what came back. That is the cheapest honest red:

```
hindsight_search_pages("some query")  →  "Hindsight memory is disabled for this workspace."
```

The tool list the child was offered lives in its own log (`request/header` → `data.header.tools[]`,
`zstd -dc`), which is also how you prove the tool was reachable at all.

## 2. Find the exact line, and check upstream before inventing a fix

Read the installed bundle around the registration and grep for the guard:

```
grep -n "workspaceForAgent\|registerTools\|origin === \"subagent\"" <dist>/dsh.js
```

Fetch the upstream source for the same file (raw.githubusercontent.com) and diff its intent: the
guard is usually deliberate for ONE path (here: no second automatic recall, no duplicate retain of
a conversation the parent already stores) and wrong for another (the TOOL body). Fix only the wrong
path. §Check the published versions first (`npm view <pkg> versions`): no release means a pinned
local patch, and the report must say so.

## 3. Patch deterministically from a kit script, never by hand

`scripts/<vendor>-<fix>.mjs` with four modes, because a reinstall of the plugin silently reverts:

- `--check` → exit 0 patched, **3 unpatched**, 1 unrecognized. Exit 3 is what makes convergence
  possible: `run()`-style helpers collapse any non-zero to failure, so use `spawnSync` and read the
  code.
- `--apply` → exact string replace, refuse unless the anchor occurs exactly once AND the guard you
  must not touch still occurs exactly once; keep a `<file>.pre-<fix>` backup.
- `--revert` → restore the backup.
- `--probe` → see step 4.

Wire it into `scripts/kit-update.mjs`: report the state on every run, add a `plan` action when
unpatched (a non-empty plan defeats the "nothing to do" early return), and re-apply in the converge
section. Print the sha256 before and after; the diff of the file against its backup must be the one
line you meant (that diff is the review artifact).

## 4. Prove the patched bytes WITHOUT a server restart

The live server keeps the old module in memory, so a session on it cannot show green. Drive the
plugin's own tool bodies the way the harness does — a fake context is enough and is not a mock of
the thing under test:

```js
const registered = []
const mod = await import(pathToFileURL(dist).href)
mod.apply({ on() {}, inject(_n, cb) { cb({ tools: { register: d => registered.push(d), schemas: () => registered.map(d => ({ name: d.name })) } }) } })
const tool = registered.find(d => d.name === 'the_tool')
const exec = { agent: { session: { header: { id: 'probe', origin: 'subagent', cwd } } } }
await tool.execute({}, exec)   // the exact caller shape the harness passes
```

Run it before (`--revert`) and after (`--apply`): red 1 → green 0 with real data (here 48 chars of
"disabled" → 9,414 chars of bank pages). State plainly that live-green needs the next boot.

## 5. Wire the boot, or the next reinstall undoes it

`kit-update` is what the `dsh` wrapper runs before every boot; that is the only reason the patch
survives a vendor reinstall. Confirm with `kit-update --check` → `kit.current`, and name the action
(`patch-hindsight-tools`) in the report.

## Failure this prevents

A hand-edited `node_modules`/dist file that the next `npm install` or vendor update silently
reverts, leaving a memory tool that reports "disabled" only inside child sessions — invisible to the
root agent that would otherwise notice, and expensive to re-diagnose from the surface.
