---
name: "remove-a-tool-from-dsh-kit"
description: "Remove one external tool from the dsh-kit supply (files, provisioning, start scripts, prompt sections, docs, plugin tarballs) and get every kit gate green, including the repack-order and grep traps."
whenToUse: "Use in /home/iustimov/dsh-kit when the owner decides a shipped optional tool (Headroom, or any binary in scripts/provision-tools.mjs) must disappear from the kit: delete its files, stop provisioning it, and fix every doc that claims it is installed. Not for adding a tool or for changing a preset."
metadata:
  evolvedFrom: "task-mwkigak3-5y7y50 (BACKEND, 2026-11-17): removed Headroom from dsh-kit and narrowed the RTK prompt section; gates green."
  evolvedAt: "2026-11-17T09:55:24.774Z"
---

# Remove one external tool from the dsh-kit supply

The kit ships optional binaries (`scripts/provision-tools.mjs`), start-script branches that
wire them, files under `profile/` and `scripts/`, docs that list them, and packed plugin
tarballs that contain prompt text about them. Removing one touches all of those and three
gates that will fail loudly if one is missed.

## 1. Inventory before you edit

```bash
cd /home/iustimov/dsh-kit
grep -rni <tool> . --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=reports \
  --exclude-dir=.serena --exclude-dir=.cache --exclude-dir=.dsh --exclude-dir=.playwright-mcp
```

`reports/`, `.dsh/`, `.cache/`, `docs/cases/` are history: never rewrite them.

**Trap: a bare `grep -rn <tool> scripts/` can match a git-ignored nested dependency.** This
kit has `scripts/designmap-api/node_modules/` (generated, `git check-ignore` confirms). Its
zod sources say "headroom" in a test comment. The kit-mention check is only meaningful with
`--exclude-dir=node_modules`; report the vendored hit instead of "fixing" it.

## 2. Check whether a helper is really the tool's alone

The brief may say "remove the uv/python step if it exists only for this tool". Verify:

```bash
grep -n "ensureUv\|installUvTool\|ensureOnPath" scripts/provision-tools.mjs
```

`ensureUv()` is called by `installUvTool()`, which installs semgrep, serena and trafilatura.
So keep the helper and rewrite only its docstring (it must stop claiming the removed tool is
its purpose) plus the file-header KEYWORDS. Delete a helper only when this grep shows no
other caller.

## 3. Delete files and every wiring point

- `git rm` the tool's own files (`profile/<tool>.patch.yml`, `scripts/<tool>.mjs`). `git rm`
  stages the deletion; say so in the report so the orchestrator commits deliberately.
- `start.sh` and `start.ps1`: remove the tool branch, its variables, the `--patch` splat that
  fed it, the header `INPUTS`/`KEYWORDS` lines and the `BEHAVIOUR ON EDGE CASES` bullet. Then
  `bash -n start.sh` (there is no pwsh on this machine, so the `.ps1` is edit-reviewed only).
- `scripts/provision-tools.mjs`: delete the `TOOLS` entry, the tool name in the header
  KEYWORDS, and any sentence in `--apply`/edge-case prose that promises the tool's install
  path. `node --check` it.
- `scripts/kit-update.mjs`: the `--no-tools` usage list and the convergence comment.
- `install.sh` / `install.ps1`: the "external binaries" comment lists the tool. Not always in
  the brief's scope list, but leaving it promises something the installer no longer does.

## 4. Docs: keep measurements, mark the supply change

A measurement/design doc (`docs/CONTEXT-ECONOMY-DESIGN.md`) is evidence, not a supply
description. Do **not** delete its numbers or its "do not do X" table row. Add ONE dated
sentence near the top: the layer was removed from the kit on the date, from files, scripts,
the external-tool install, and documents, on the basis of these measurements, so mentions
below are history. The compiler's own variable name (`headroomTokens` in the threshold
formula) is not a mention of the tool: leave it.

Supply docs (NOTICE, README.md, USERGUIDE.md, rules/DEPLOYMENT.md) lose the tool completely:
the licence bullet, the tools table row, the tree entries, the whole operating section and
any `--patch .../<tool>/...` parenthetical. For a diagram HTML, keep the geometry: if a node
only states the measurement, change its one `<text>` caption (e.g. `снят 17.11; 0.34%`)
instead of deleting the node.

## 5. Repack, then run the gates in this order

```bash
node scripts/pack-plugin.mjs --dir plugins/<pkg> --dry-run   # shows old -> new patch version
node scripts/pack-plugin.mjs --dir plugins/<pkg>             # bumps package.json, deletes old tgz
node scripts/rtk-selftest.mjs                                # exit 0 only when filtering unchanged
make verify                                                  # check-portability + check-documentation
node scripts/provision-tools.mjs --check                     # exits 0, lists N/N, no removed tool
```

**Trap: `make verify` fails `tarball:matches-source` until every touched plugin is repacked.**
Run `pack-plugin` first; `pack-plugin` itself bumps the patch version and removes the old
`.tgz`, so never hand-edit the version. `check-portability` also prints
`fatal: path 'plugins/cc-dsh-*.tgz' exists on disk, but not in 'HEAD'` for a fresh untracked
tarball — that message is harmless while the summary still says `17/17 ... passed`.

## 6. Prove the prompt text, don't trust the source string

A prompt section is a template literal; backticks and line breaks are easy to get wrong.
Render the real plugin through its own `apply()` with a fake context and quote the output:

```bash
cat > /tmp/render-section.mjs <<'EOF'
import { apply } from '/home/iustimov/dsh-kit/plugins/rtk/rtk.mjs'
let captured = null
const ctx = { effect: (cb) => cb(),
  systemPrompt: { getSectionOrder: () => undefined, section: (o) => { captured = o.text(); return () => {} } },
  on: () => {} }
apply(ctx, { bin: '/home/iustimov/.local/bin/rtk' })
console.log(captured)
EOF
node /tmp/render-section.mjs
```

For the orchestrator's `CHILD_POLICY` it is exported, so
`node -e "import('./plugins/orchestrator/orchestrator.mjs').then(m=>console.log(m.CHILD_POLICY))"`
is enough. Quote the rendered text in the report; check the acceptance limit (e.g. "at most
five commands named") by reading that output, not the source.
