---
name: "add-a-host-level-tool-plugin-to-dsh-kit"
description: "Add a tool plugin that every preset must receive (cheap code outline, symbol lookup): measure the candidate, choose the external-binary shape, mount on the host row, pin the binary, fix every plugin count, prove with a fake context, and repack."
metadata:
  evolvedFrom: "dsh-kit session 2026-11-17: added @cc/dsh-outline 0.1.1 (tool outline, host-level row, code-skeleton-mcp 0.1.3 pinned) after measuring 91–94% savings; tasks task-mwkjc7nt-2kaqxc / task-mwkjolvg-31h0s4 / task-mwkjuuea-btst25."
  evolvedAt: "2026-11-17T10:29:55.928Z"
---

# Add a host-level "reading" tool plugin to dsh-kit

Use when the kit needs a tool that every agent should have (a cheap file outline, a symbol
lookup, a repo map) and the work is a **tool**, not a policy. Steps in order.

## 0. Measure the candidate before designing
Run the candidate on 2–3 real files of this repo, warm cache, and record raw bytes →
tool bytes, wall time, determinism (two runs `diff`), and which languages actually work.
A tool that saves <50% or takes >2 s is rejected at this step. Observed 2026-11-17:
`code-skeleton-mcp outline <file>` 83 148 → 4 791 B (−94.2%, 0.4 s, deterministic);
`repomix --compress` on a 31 KB directory took 14 s for 38% and needs a directory, not a
file — rejected as an agent tool.

## 1. Choose the kit's dependency shape
There are no runtime `dependencies` in kit plugins (the 2026-11-16 `pnpm add` incident).
Two allowed shapes:
- external binary + provisioning pin + degrade (rtk, babysitter, marp) — preferred;
- build-time bundle into `dist/` with the dependency in `devDependencies` (designmap).
An in-process rewrite would save ~300 ms and cost megabytes in every installed tarball;
take it only if the external process is measurably too slow.

## 2. Probe the binary honestly
If the CLI has no `--version` (an unknown first argument may start an MCP server), the
readiness probe must be a **real call on the plugin's own file**. Inspect the exit code on
failure before writing any docstring: `code-skeleton-mcp` exits non-zero with the reason on
stderr, so `EXIT` is the real code — do not claim `EMPTY_OUTPUT` or "exits 0 on failure"
without running it.

## 3. Mount on the HOST row, not in presets
Put the row in the top part of `profile/cordis.patch.yml`, **before** the first `preset-*`
block (in 2026-11 the preset blocks start around line 607, host rows around 380-400). A host
row is inherited by the root and all seven presets, which is what "useful to every preset"
means; adding the row to each preset duplicates the prompt text once per preset.
Register per agent with `ctx.on('agent/created', ({ agent }) => agent.ctx.tools.register(tool))`
**without** a preset filter (see `plugins/papers/papers.mjs`, `plugins/analysis/analysis.mjs`).

## 4. Provison a pinned binary
`scripts/provision-tools.mjs`: add `PINS.<toolName>: '<version>'`, a TOOLS entry whose
`install` is `installWithNpm('<pkg>@<version>')` (or `installUvTool` for Python), and a
`detect` that reads the version from the installed package's `manifest`, not from a
`--version` flag the CLI may not implement. `node scripts/provision-tools.mjs --check` must
list it and stay `n/n`.

## 5. Count and document — the trap
`plugins/inventory.json` gets a row (`mounted: true`). Then **every stated plugin count**
must move together: `README.md`, `USERGUIDE.md`, `rules/DEPLOYMENT.md`, plus a NOTICE
attribution for the external tool's licence. `scripts/check-documentation.mjs` counts only
plugins whose files are **tracked by git**, so `git add plugins/<name>` before running it,
or it reports one fewer than the inventory.

## 6. Prove it without restarting :3080
Write `scripts/<name>-selftest.mjs` that exports the testable functions (`resolveX`,
`parseX`, `buildXResult`) and asserts: real-file saving on two files, byte-identical second
run, the degradation path (a `PATH` with a fake binary exiting 127 → `null`, no tool
registered), a broken-output path, and a size cap. Then drive the plugin through a fake
host:

```js
const handlers = []
const ctx = { systemPrompt: { section: () => () => {}, getSectionOrder: () => 1 },
  effect: (f) => f(), on: (e, h) => { if (e === 'agent/created') handlers.push(h) } }
plugin.apply(ctx, {})
const tools = []
const agent = { ctx: { tools: { register: (t) => tools.push(t) } }, session: { header: { cwd } } }
handlers.forEach((h) => h({ agent }))       // repeat for each preset name you claim
```

Repeating this for four presets is the only proof available while the live server keeps its
old bytes; the live header is the owner's restart step — say so instead of claiming it.

## 7. Pack, then re-pack after every text fix
`node scripts/pack-plugin.mjs --dir plugins/<name>` (first pack: `--no-bump` at 0.1.0).
A text fix after packing needs a version bump: `pack-plugin` refuses to overwrite an
existing tarball at the same version, because a `file:` dependency would serve the old
bytes from the profile lockfile. Verify `tar -xzOf plugins/<pkg>.tgz package/<file> | diff -`
for every packed file.

## 8. Traps that cost a round
- **Numbers in prose must be the tool's rendered bytes.** `JSON.stringify(value, null, 2)`
  drops the CLI's trailing newline, so `wc -c` on CLI stdout is one byte more than what the
  model sees. Quote the tool's number; a reviewer will catch the off-by-one.
- **Do not over-claim languages.** `code-skeleton-mcp` 0.1.3 reports functions/classes for
  JS/TS/TSX/Python but only types for Go; test each language you name and state the gap.
- **The prompt section and the policy have different owners.** The tool's section teaches
  the tool (outline → `read` range); the "do not dump files through `sed`/`cat`" rule stays
  in the specialist policy. One text, one owner — do not copy both into both.
