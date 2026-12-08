---
name: "add-a-kit-agent-preset"
description: "Add or change an agent preset (role tool set) in the dsh-kit profile: the four plugins that encode the role list, the packed docs that must be repacked, and the two-server proof, without touching the running :3080."
whenToUse: "Use when adding, renaming or removing a role/preset in dsh-kit, or when a new preset does not appear in the composer roster."
metadata:
  evolvedFrom: "dsh-kit session 2026-11-27: added preset-devops; found the silent mount failure from a required tool-todo config, and the roster proof on a throwaway DSH_HOME at :3082."
  evolvedAt: "2026-11-27T11:09:51.839Z"
---

# Add an agent preset (role tool set) to dsh-kit

A preset is a declaration in `profile/cordis.patch.yml`; a ROLE is a name in the
orchestrator that resolves to it. One role touches FOUR places in the kit plus the packed docs,
and a missed place fails silently (no tools, or a gate that blocks reconnaissance).

## 1. The declaration (kit source)

In `profile/cordis.patch.yml`, inside the same `- insert:` list as the other
`preset-*` rows, add:

```yaml
    - id: preset-<id>
      name: '@deepseek-ai/dsh-agent-preset'
      config:
        id: <id>            # lowercase letters/digits/hyphens, unique
        name: <Display name>
        description: <one line>
        order: <n>          # roster position; leave gaps is fine (e.g. 45 between 40 and 50)
        plugins:
          ...               # copy the plugin rows of the closest existing preset and change what the role needs
```

Rules of thumb from the shipped presets:
- Read-only: `tool-fs` with `config: { write: false, edit: false }`. `write: false` alone is the
  reviewer style; `edit` also has to be false or the role keeps a surgical editor.
- A reconnaissance role needs `tool-bash` (git log, rg, wc are how architecture is measured) but
  no `tool-web` if external state belongs to RESEARCH.
- Copy the whole `compaction` group (compaction-basic + command-compact +
  tool-result-pruner) or a long read dies on context.
- **A plugin row whose config is REQUIRED must carry it.** `tool-todo` requires
  `config: { allowParallelInProgress: true|false }` (the schema has no default). A row missing it
  fails the WHOLE preset mount **silently**: the preset never appears in the composer roster and
  nothing is logged. Copy a neighbouring preset's rows verbatim, configs included, and check every
  required key when you write a row from memory (measured 2026-11-27: a devops preset with a bare
  `tool-todo` row mounted nothing; the roster simply lacked it).
- `!!js` in `disabled` is fine; a plain YAML parser warns `Unresolved tag` but still parses.

Then add a row to the **tool-families** config in the same file (inside `config.families` for the
allow list, and inside `config.budgets` for the numbers):

```yaml
          <id>:
            allow: [...]            # the role's whole visible surface (a name not listed is REMOVED)
            deny: ['mcp__playwright__*']
            projectDeny: ['mcp__godot__*']
```

Why: MCP tools are registered at the HOST before a preset is chosen, so the preset's own plugin
list cannot remove them; this row is the only seam. A preset without a row keeps the full MCP
surface. `budgets.<id>.tools` is a RED threshold above 1.5x; `recommended` only warns.

## 2. The role registry (orchestrator plugin)

`plugins/orchestrator/orchestrator.mjs`:
- add the preset id to `PRESET_IDS` (roster order);
- add role spellings to `ROLE_PRESETS` (keys are `normalizeRole` output: lowercase letters and
  digits only, so `CONTEXT-GATHERER` → `contextgatherer`);
- update the numbers in prose: `PRESET_IDS` holds the CHILD presets, the orchestrator is one more.
  Count carefully instead of copying: with eleven children, "The eleven roles are the tool sets:
  ... The orchestrator is the twelfth seat" is correct;
- update `delegate_task` description + role param example list, the `preset` enum description and
  the "names none of the N tool compositions" / "one of the N roles" error texts;
- if the role changes delegation behaviour, add the refusal where it belongs (before a task row
  exists and before a child starts) and a unit test with the fake harness in
  `plugins/orchestrator/test/`.

## 3. The read-only gate (analysis plugin)

If the preset has no write/edit tool, add its id to the `readOnly` Set in
`plugins/analysis/store.mjs` (currently `research`, `reviewer`, `critic`). Otherwise every
delegation to it is refused `analysis_required` for L1/L2 work, which is nonsense for a
reconnaissance child. The exemption keys on the RESOLVED PRESET, not the role label.

## 4. The docs and policies the gates read

- `rules/DEPLOYMENT.md` MUST contain the exact string `preset-<id>`: `scripts/check-documentation.mjs`
  claims "every role preset is named in the procedure" and fails otherwise.
- Update the preset count there ("Eleven/Twelve declarations") and any table row ("the N presets").
- `README.md`, `USERGUIDE.md`, `docs/PRESET-PLAYBOOKS.md`, the plugin READMEs and the
  tool-families proof (`scripts/tool-families-proof.mjs` has its own POLICY + PRESETS copy by
  design) all enumerate roles; a stale count is the usual residue.
- `scripts/check-prompt-playbooks.mjs` has a `PLAYBOOK` map of persona anchors per preset and
  fails closed in both directions: a new preset row needs an entry there, and its message says how
  many presets the check knows.
- **The case-tool policy enumerates presets twice**: `plugins/test-cases/test-cases.mjs`
  (`DEFAULT_ROLE_TOOLS`) and `plugins/test-cases/lib/acceptance.mjs` (`KNOWN_PRESETS`). An
  acceptance test asserts the two agree, so a new preset is refused until both list it; also add
  its row to `plugins/test-cases/README.md` (the role-availability table is compared with
  `DEFAULT_ROLE_TOOLS` by `scripts/check-role-table.mjs`).
- `scripts/context-budget.mjs` has a `KIT_PRESETS` list: a preset omitted there is simply never
  measured.

## 5. Repack every plugin whose PACKED files changed

A plugin README is packed, so editing it without repacking fails `tarball:matches-source`.

```
node scripts/pack-plugin.mjs --dir plugins/orchestrator
node scripts/pack-plugin.mjs --dir plugins/analysis
node scripts/pack-plugin.mjs --dir plugins/test-cases
make verify    # 20/20 portability + documentation ok
```

`make verify` must print "every role preset is named in the procedure — N preset(s), all
documented". Test files are NOT packed for the orchestrator (`files` lists only the module and
README), so editing a test does not force a repack; check the plugin's `package.json` `files`.

## 6. Prove it without touching the running server

Never edit `$DSH_HOME/profiles/web/cordis.patch.yml` while `dsh web` runs (the loader
re-composes presets on save and can half-mount the host).

1. Parse the patch with the harness's own YAML parser and print every `preset-*` row + order
   (catches an indentation error early; `!!js` warnings are expected).
2. **A row that COMPOSES is not a row that MOUNTS.** `--dump-config` proves YAML and plugin names
   only. To prove activation, boot a server whose profile file carries the row (closest to what
   `kit-update` writes) or an overlay:

```bash
# profile-file route: a throwaway home whose profile patch is the kit's file plus the row
node - <<'EOF'
const { cpSync, mkdirSync } = require('node:fs')
mkdirSync('/tmp/dsh-<id>/profiles', { recursive: true })
cpSync(process.env.HOME + '/.npm/dsh/profiles/web', '/tmp/dsh-<id>/profiles/web', { recursive: true })
cpSync('profile/cordis.patch.yml', '/tmp/dsh-<id>/profiles/web/cordis.patch.yml')   // then splice the row in
EOF
DSH_HOME=/tmp/dsh-<id> setsid nohup script -qec "node /home/iustimov/.npm/node/lib/node_modules/@deepseek-ai/dsh/lib/bin.js --profile web --port 3082 --no-open" /tmp/dsh-<id>.typescript > /tmp/dsh-<id>.log 2>&1 < /dev/null &
# script(1) gives the process a TTY: without one the launch URL is never printed
```

3. Read the composer picker as the evidence: click the preset button and list the menu items in
   the page (a preset that failed to mount is simply ABSENT, and the boot log stays silent):

```js
Array.from(document.querySelectorAll('[role=menuitem]')).map((el) => (el.textContent || '').slice(0, 30))
```

   The new preset must sit at its `order` position. Screenshot it. If it is missing, BISECT the
   plugin rows with throwaway presets in the same profile copy (persona-only first, then one group
   at a time): the mount diagnostic is not in the log, and the required-config trap in §1 is the
   first suspect.
4. Kill the NODE process by pid (`pgrep -af "port 3082"`; never `pkill -f "port 3082"` from inside
   the same shell command — the pattern matches the shell itself), and remove the throwaway home.

What this proves: the declaration composes AND mounts, and the roster shows it. What it does NOT
prove: the child's real tool header — that needs a delegated child in a restarted deployment and a
read of `agent-preset/selected` + `request/header` in its session log.

## 7. Proving the requirements (analysis + case library)

With the project-state core mounted, a requirement marked `proven` needs a TEST row whose evidence
carries `<runId>:red:fail` and `<runId>:green:pass`. That TEST row is the mirror of a recorded
automated case with a measured red and green, so the case surface (`case_record`/`case_run`) must
be mounted for the session doing the proof; if it is not, delegate the case to TESTER (it has the
tools) or the requirement stays `planned`/`deferred` — never hand-edit the TEST row.

## Activate the real deployment

Stop the web server, then run `./start.sh` (or `scripts/kit-update.mjs --apply` followed by a
restart): it converges `profile/cordis.patch.yml` and installs the repacked tarballs. A new
preset is not visible to an already-running server. `kit-update --keep-model-config` preserves the
machine's `agent-default-model` row verbatim, so a per-role effort default must live in
`role-model` rules, not in that row.
