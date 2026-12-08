---
name: "dsh-second-server-plugin-proof"
description: "Prove an uninstalled DSH plugin, preset or role change on a second `dsh --profile web --patch` server and in a real browser or child agent, without touching the running :3080 install."
metadata:
  evolvedFrom: "task-mwko0l2j-gqluze (P0.3 orchestrator policy + Playwright removal, 2026-11-17): the `disabled:` override on profile-inserted rows was a silent no-op and `node $(which dsh)` failed; the profile-copy workaround and the pid-from-/proc cleanup were needed."
  evolvedAt: "2026-11-17T12:45:23.426Z"
---

# Prove a kit plugin, preset or role change on a second DSH server

Use when a change lives in `plugins/<name>/` or `profile/cordis.patch.yml` (a preset/role) and
the human's `:3080` must keep running the OLD installed tarball. Proven on
`@cc/dsh-taskboard` 0.1.35→0.1.37, `@cc/dsh-design-map` 0.1.7→0.1.8, `@cc/dsh-project-rules`
0.1.1→0.1.2, the `critic` preset (2026-11-10), and the orchestrator policy section
(tool-families 0.1.10 / orchestrator 0.1.51, 2026-11-17).

## 1. Pack, extract, and give the scratch copy its own imports

```
node scripts/pack-plugin.mjs --dir plugins/<name>        # bumps version, prints sha256
rm -rf /tmp/<name>-scratch && mkdir -p /tmp/<name>-scratch
tar -xzf plugins/<pkg>-<version>.tgz -C /tmp/<name>-scratch --strip-components=1
mkdir -p /tmp/<name>-scratch/node_modules/@deepseek-ai
ln -sfn /home/iustimov/.npm/node/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/dsh-tools \
        /tmp/<name>-scratch/node_modules/@deepseek-ai/dsh-tools
node -e "import('/tmp/<name>-scratch/<name>.mjs').then(m=>console.log(Object.keys(m)))"
```

The symlink is the step that fails loudly and costs a restart: the loader resolves the ROW
specifier itself, but the plugin's own `import '@deepseek-ai/dsh-tools'` goes through ordinary
Node resolution from the file's directory. Without it the row reports
`failed to import: ERR_MODULE_NOT_FOUND` and every dependent row (orchestrator: "waiting for
service: taskboard") silently stays pending. Check the boot log for `did not activate`.

## 2. Overlay: insert scratch rows; disable the installed row — or copy the profile

Preferred overlay (`/tmp/<name>-overlay.yml`):

```yaml
- id: <installed-row-id>            # e.g. taskboard / orchestrator
  name: '@cc/dsh-<pkg>'
  disabled: true

- insert:
    - id: <installed-row-id>-strict  # distinct loader id
      name: '/tmp/<name>-scratch/<name>.mjs'   # absolute path -> file: URL
      config: { ...same config keys as the installed row... }
```

The disable is needed because a browser client module is identified by the PACKAGE NAME found by
walking up from the row's module URL, and "distinct active Loader sources for that package are a
composition error".

**A `- id: <row> / disabled: true` patch is a SILENT NO-OP for a row the PROFILE PATCH inserts.**
Measured 2026-11-17 with `--dump-config`: `tool-families`, `orchestrator` and `proof-guard`
(origins `profiles/web/cordis.patch.yml`) stayed active and no `patch:` warning was printed,
while base-bundle rows (`rtk`, `session-budget`) did get `disabled: true`. Do not trust the absence
of a warning — always grep the composed dump for the row. If the row cannot be disabled, copy the
profile instead:

```
P=$DSH_HOME/profiles/web-<tag>
mkdir -p $P
cp $DSH_HOME/profiles/web/{package.json,pnpm-lock.yaml,pnpm-workspace.yaml,cordis.yml,cordis.patch.yml} $P/
ln -s ../web/node_modules $P/node_modules
# splice the row block mechanically: replace it with the kit block, name: file:///tmp/<name>-scratch/<name>.mjs
dsh --profile web-<tag> --dump-config | grep -A3 'id: <row>'
```

This copy is a sibling profile: the live server keeps `profiles/web`. Delete the copy afterwards.

**A preset row is an insert too**: `- id: preset-<name>` with `name:
'@deepseek-ai/dsh-agent-preset'` and the whole `config` block. Extract it from the kit's patch
mechanically (slice `- id: preset-<name>` to the next `# ──`), de-indent one level, and diff the
normalized block against the source, so the proof shows the shipped bytes rather than a retyped
copy.

## 3. Boot the second server

```
DSH_HOME=$HOME/.npm/dsh nohup dsh --profile web \
  --patch /tmp/<name>-overlay.yml --port 3081 --no-open > /tmp/dsh-3081.log 2>&1 &
grep -o 'http://127.0.0.1:3081/?token=[A-Za-z0-9_-]*' /tmp/dsh-3081.log
```

`dsh` is a shell wrapper, so `nohup node $(which dsh)` dies with
`SyntaxError: Invalid or unexpected token` — run the wrapper itself. Readiness takes ~20-40 s; the
log also carries unrelated MCP/Python noise (godot attach), so grep for the token URL. `:3080`
keeps the old module in memory; never reinstall into the profile and never edit
`$DSH_HOME/profiles/web/cordis.patch.yml` while it runs.

## 4. Writes from the second server are refused on the first server's sessions

A panel write runs a HOST command attributed to the chat session. A session `:3080` owns answers
`session "session-..." is already owned by an active write handle`. Open an existing chat only
to READ; for any write, click **New session** on `:3081` first. The new chat inherits the
WORKSPACE of the chat that was selected when you clicked — select the right workspace first, or
your fixture will be in the wrong tree.

A temp workspace does not help: the sidebar lists `$DSH_HOME/storages/workspace.json`, and
hand-created session dirs alone never appear.

## 5. A delegated child's bash has its OWN /tmp

`tool-bash` runs in a workspace-write sandbox: the child's `/tmp` is a private tmpfs, and the
`write` tool writes the HOST filesystem. A fixture at `/tmp/x` is invisible to the child's bash
while `write /tmp/x` "succeeds" — measured, and the child spent 6 calls discovering it. Put the
fixture INSIDE the chat's workspace and have the child copy it to a scratch dir there.

## 6. The session log is the evidence, for tools AND for the system prompt

Do not infer either from the preset. Read the session under
`$DSH_HOME/sessions/<workspace-slug>/<session-id>/session.v4.jsonl.zstd`
(`zstd -dc`, not Node's `zstdDecompressSync`, which decodes only the FIRST frame):

- `agent-preset/selected` → `{"agentPreset": "critic"}` — the preset that was actually applied;
- `request/header` → `data.header.tools[]` (NOT `data.header.config.tools`) — every tool the
  session was offered, by name. That is the only honest answer to "does the child have X?";
- `system/message` → `data.message.content[].text` — the assembled system prompt for that step.
  A prompt SECTION is identified by its rendered heading, not by its registered name:
  `deployment:orchestrator-policy` never appears in the text, `## Orchestration policy
  (deployment)` does. An empty section is filtered out of the message, so presence of the heading
  is the test.

Root-mounted plugins (the MCP bridge from `$DSH_HOME/cordis.patch.yml`, hindsight, the kit's
skills/taskboard) register host-wide, so a preset that declares "no browser" still gets
`mcp__playwright__*` from the bridge unless a `tools.restrict` row removes it. Report that as the
measured state and leave placement to whoever owns MCP; do not disable the bridge in the overlay
to make the claim true.

New session dirs are identified with `find … -newermt '<start>'` (or `-mmin`), never by a sorted
`ls` diff; every browser run may create more than one.

## 7. Drive your own Chromium — the Playwright MCP browser may be shared

Another agent can navigate the MCP browser mid-run. Use the kit's pinned `playwright-core`:

```js
const browser = await chromium.launch({
  executablePath: '/home/iustimov/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome',
  headless: true, args: ['--no-sandbox'] })
```

Locator facts that saved retries: the sidebar workspace node starts expanded or not (click until
`aria-expanded === 'true'`); `page.on('dialog', d => d.accept())` or Remove/Close do nothing; the
list view only mounts when Board is switched off, so querying `.tb-listrow` on a board returns
`[]` and a cleanup loop "succeeds" with probes still on the board; a filter box left filled makes
a freshly created row invisible. A preset is chosen on a BLANK session through the hero seat
(`button[aria-haspopup="menu"][aria-expanded]`, menu items by DISPLAY name — "Creator mode" is
preset id `cordis`); this build has no UI to set a default for new sessions, so a session can only
be CREATED with the profile default (`orchestrator`).

## 8. Leave the machine as found

Kill the second server by its pid read from `/proc/*/cmdline`; `pkill -f 'port 3081'` also matches
the shell command that contains the pattern and kills your own run. Copy the evidence out
(`FINDINGS.md`, decoded session logs, server log, proof stdout) to `reports/<task>/` before
deleting the probe session dirs (`session-*` and bare-uuid children alike); a probe session that
sent a message MUST be deleted, or the human sees it in the sidebar. Remove the copied profile and
any in-repo fixture, then re-check that `:3080` still listens on the same pid and that the kit
patch's hashes did not change.
