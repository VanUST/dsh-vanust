# dsh-kit

Portable setup for **DeepSeek Harness (dsh)** plus the 20 packages this
deployment needs beyond upstream, across all your machines (2× Linux, 1× Windows).
`plugins/inventory.json` is the single source of truth for the set. Nineteen of the packages are
plugins the profile mounts; the twentieth is `@cc/dsh-host-kit`, the shared host-adapter library
the plugins import, not a plugin of its own.

Four packages come from npm beside the tarballs, pinned in
[`profile/external-plugins.json`](profile/external-plugins.json) and installed by the same
convergence: `dshmarket` (plugin market), `dsh-better-sidebar` (right sidebar workbench),
`dsh-context` (context and cost insight) and `cc-safety-net` (pre-execution command guard). The in-repo `@cc/dsh-phone` 0.4.2 is a bundle of the kit
profile and adds the «Телефон» button with its QR code; `dsh-mobile-plugin` is not part of the
set.

## Start here

| you want to… | read |
|---|---|
| know what the kit adds and which plugin does what | this page (the catalog below) |
| work in the repository: layout, tools, presets, deployment, verification, traps | [docs/GUIDE.md](docs/GUIDE.md) |
| install, update, roll back or operate a machine | [rules/DEPLOYMENT.md](rules/DEPLOYMENT.md) |
| write a report or a task in the project's words | [docs/TERMINOLOGY.md](docs/TERMINOLOGY.md) |
| know what a preset is supposed to prove | the role personas in [profile/cordis.patch.yml](profile/cordis.patch.yml) |

New machine in one line: `./install.sh` then `./start.sh`. Before the first change in this
repository, read [AGENTS.md](AGENTS.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): the
working rules and the boundaries. The traps measured earlier stay in the guide's archive.



- **`@cc/dsh-image-window`** — keeps only the newest image in a session's request by offloading
  the one that falls out of the window as a new image arrives. The harness's own image offload is
  reactive and removes the *oldest* image after the route rejects the request; that head rewrite
  re-billed 1,783,829 of 2,260,222 fresh tokens in one measured session, while the tail rewrite
  this row performs projects 440,944 for the same session. `keepImages` raises the window.
- **`@cc/dsh-tail-pruner`** — holds a session under a token budget by pruning the **newest**
  over-sized tool results first, so the point where a provider's prefix cache breaks stays at the
  tail. The harness pruner runs only after the context crossed the compaction threshold and
  rewrites every result over 8192 characters from the *oldest*: measured 2026-11-20 over three
  days (22 938 steps, 5.56 B tokens of prompt, 99.13% cached), 53 prune passes paid 12.2 M of the
  48.2 M fresh tokens, and replaying the recorded sessions under the tail policy keeps 3.4% of
  that re-bill. `budgetRatio` (0.40 since 2026-11-30 — 419 430 tokens of a 1M window, a ~420K
  ceiling under the 0.5 compaction threshold; 0.38 claimed 400K but a live session sat
  8–36K above it, because the protected results cannot be pruned), `thresholdChars` (4096, so a read at the recorded
  median of 4 112 characters — not the 5 KB an earlier note claimed — shrinks to 2 599) and `protectResults: 3` are the knobs; the harness pruner and compaction stay
  mounted as the net.
- **`@cc/dsh-notify`** — a desktop notification when an agent finishes a turn and when it asks
  the user a question: `notify-send` on Linux, a WinRT toast (with a tray-balloon fallback)
  through `powershell.exe` on Windows, `osascript` on macOS. The notifier is spawned detached
  with argv-only arguments — no shell, and the text travels in environment variables on
  Windows — so it cannot block a turn, and a machine with no notifier loses the popup and
  nothing else. Silence it with `DSH_NOTIFY_DISABLED=1`.
- **`@cc/dsh-presentation`** — two tools over one style system: `presentation` turns a JSON
  deck spec into a standalone HTML deck, `dashboard` turns a board spec into a KPI board.
  Both files carry their CSS, their charts and their player inline, so they open in the
  Sidebar document preview (a sandboxed frame with an opaque origin), in a browser and in a
  PDF printer with no network and no sibling file. Five themes are one token layer
  (`ember`, `graphite`, `aurora`, `mono`, `paper`); the motion is CSS plus
  `requestAnimationFrame` — 150–320 ms ease-out, fragments on advance, count-up numbers,
  drawn chart lines — because a vendored animation library would add ~190 KB to every deck
  for the same effect (the survey is in git history). The deck player
  gives arrows/space, full screen, an overview grid, speaker notes and one printed slide
  per page; a click advances the slide, which is also how the previewed frame takes the
  keyboard.
- **`@cc/dsh-project-rules`** — one workspace rules file, `.dsh/rules.md`, rendered as
  ONE system-prompt section for every agent and subagent and edited inside the **Plan**
  panel, under **Rules**, by the **human alone**. The editor is part of the single Plan
  client; there is no separate Rules client or chat button, and the standalone report has no
  editor. It works only for the currently open live session. The file is read-only for
  agents: a `tools/pre-execute` guard refuses `write`/`edit` on the resolved path and a
  `bash`/`pwsh` command that names it with the code `rules_human_only`, while the editor's
  `/project-rules` command is a different registry and keeps working. Guardrail, not jail -
  an obfuscated path is outside a string match; the roles with no shell are the hard version.
  Typing is local; Save writes the file through `/project-rules` and nothing else. The
  section re-reads the file only at a turn boundary and keeps the previous string when the
  bytes are unchanged, so an edit mid-turn cannot invalidate the provider's cached prefix.
- **`@cc/dsh-host-kit`** — the shared library the kit's plugins import, not a plugin and not
  mounted as a profile row: `presetOf`, `installPresetGate`, `surfaceAllows`, `workingDir` —
  so the preset in force, the tool gate, the workspace and the surface allowance are decided in
  one place.
  Twelve consumer manifests declare it, and `plugins/host-kit/README.md` names the nine copies
  it replaced.
- **`@cc/dsh-godot-mcp`** — keeps a deployment's MCP server list declarative so it
  transfers between machines instead of being configured per machine. The harness's own
  MCP client bridge does the connecting; this plugin owns the canonical list, resolves
  the `uvx` launcher the Godot AI bridge needs, and reports for each declared server
  whether its tools are loadable. Its spec is projected to `$DSH_HOME/mcp-servers.json`
  and the row the loader reads is written to `$DSH_HOME/cordis.patch.yml` by
  `scripts/dsh-mcp-sync.mjs`, which imports the plugin's own row builder so the two
  cannot drift. It ships no MCP protocol code, by design: a second client implementation
  would diverge from the shipped one on precisely the details that are hard to get right.
- **`@cc/dsh-skills`** — nineteen runtime skills in one tarball: Ponytail's lazy-senior
  discipline (its test paragraph patched to the proof rule), grill-me/grilling, Karpathy
  clear-writing/explain-webpage, the UI builder loop, the proof-not-tests ruling, the literature
  review procedure, and the 2026-11-09 UX/UI testing set: a gated canvas test bridge,
  Vitest/fast-check property tests, pixelmatch/Argos visual goldens, an axe/keyboard
  audit, Maestro mobile flows and a JSON-log/Playwright-trace failure bundle. They
  register through `ctx.skills.register`; no `$DSH_HOME/skills` copy.
- **`@cc/dsh-role-model`** — a role's own model route, and a fallback that keeps the turn
  alive: before a fresh session's first request the preset's configured route is selected
  (`agent/model.select`), and a `QUOTA`/`ACCOUNT_QUOTA` failure selects the fallback and
  retries the step instead of failing it. The `architect` role is the first user:
  `openai-codex/gpt-6.2-sol`, falling back to `deepseek-official/deepseek-flash` at max
  effort. No tool, no prompt section.
- **`@cc/dsh-proof-guard`** — a `tools/pre-execute` waterfall that denies a write or edit to
  a test file unless it carries a `PROOF:` header naming the production behavior and the
  failure it prevents. `mode: warn` exists for a trial; this is friction, not proof.
- **`@cc/dsh-tool-families`** (shipped and **mounted** by this profile) — the preset→tool-family policy. MCP tools are registered at the
  host before a preset is chosen, so a preset cannot unregister them; this row expands a
  per-preset deny table against the tool names the agent can see and calls the registry's
  agent-scoped `tools.restrict`, so a family leaves the request header instead of being merely
  refused at call time. Measured on a BACKEND child: 76,959 B of 114,989 B of tool schema
  (67%) is a family the role never uses. `mcp__godot__*` is project-gated — kept only for a
  session whose cwd holds `project.godot` — and `hindsight_*` is in no row at all.
- **`@cc/dsh-workspace-plan`** (one of the 20 packages, **enabled** in `profile/cordis.patch.yml`; `plugins/inventory.json` marks it `mounted: true`) — the project panel opens from the session header button «Plan» (title «Project plan») on the project summary, which has a separate progress block for each scope (`scopes`); it also shows the event timeline, the topic tree and the HTML overview, and a new record and a hand-made event appear on the same graph. Next to **Summary** and **Graph**, **Metrics** filters work by scope, start period and topic; a number opens the work and checks behind it. Its costs cover visible turns and are reported separately from the full session counters on **Summary**; without data there is no estimate. The panel actively watches the three files in `state/workspace/` through DSH and updates live; «Refresh» is the fallback when live updates are unavailable. The same client hosts the **Rules** editor: **Plan → Rules → Save**, for the currently open live session only; the standalone report has no editor. `workspace_event` writes only `state/workspace/events.json`. The eleven retired project plugins are not installed; their source directories and 15 archives are removed from the repository. `retiredLocalPins` in `plugins/inventory.json` names those retired packages with their exact old `file:` paths only for the transition of earlier profiles: `node scripts/kit-update.mjs --check` reports the plan and `node scripts/kit-update.mjs --apply` performs it. New local changes are applied automatically by the next ordinary `dsh web` on a free port; this is neither a restart for the user nor a manual apply. Rebuild with `node plugins/workspace-plan/build-client.mjs` from `plugins/workspace-plan/src/` and `plugins/project-rules/client.js`; `node plugins/workspace-plan/build-client.mjs --check` compares the generated `client.js` with a fresh build, not the installed copy.
- **`@cc/dsh-phone`** — the phone connection for this desktop profile: the «Телефон» button opens a one-time QR code and takes the 8-character code from the phone, and pairing is managed only in the browser on this PC (`127.0.0.1`). The plugin is a bundle in `profile/package.json`. The install and pairing procedure is [§8.4 of rules/DEPLOYMENT.md](rules/DEPLOYMENT.md#84-телефон-через-tailscale-personal).

### Filling the register from the sources

The register starts empty. `node scripts/state-migrate.mjs` fills it from the sources that predate
it — `docs/analysis/*.json` → REQ (one requirement = one REQ, `analysisRef`, criteria,
`criteriaHash`, status by the plan rule), `.dsh/taskboard.json` → TASK (`boardId`, status,
revision; `reqId`/chore only when the source carries them), `docs/cases/*.json` → TEST (`caseId`,
`reqId`, `authorRole`, `testPath`, `runCommand`, `frozenHash`, `evidenceRefs`) — then regenerates
the projections. It only READS the sources. It is idempotent: a row is found again by its source
key and skipped, so a second run creates nothing and leaves every byte in `state/` unchanged.
`--dry-run` reports what would be created. A TASK without `reqId` (all board tasks written before
the requirement gate) is reported by `verify()` as `task_req_missing`; the migration does not
invent a justification.
- **`@cc/dsh-codex-signin`** — the ChatGPT Plus/Pro device-code sign-in for the
  `openai-codex` route, which the web Models page does not expose. Three orchestrator-only
  tools: `codex_signin_start` returns the verification URL and user code and keeps the flow
  running, `codex_signin_status` reports pending/authorized/cancelled/failed, and
  `codex_signin_cancel` withdraws it. The pi-ai flow writes the grant; the tools never see a
  token.
- **Role presets** — ten of the fourteen `@deepseek-ai/dsh-agent-preset` declarations in
  `profile/cordis.patch.yml`: `orchestrator`, `architect`, `ux`, `presenter`, `backend`, `devops`,
  `research`, `gatherer`, `tester`, `docs`; the other four are `standard`, `ptc`, `minimal`, `cordis`.
  **`presenter`** makes an idea land for a person outside the subject: it storyboards the
  explanation, renders it with `presentation`/`dashboard` and proves every slide in a browser.
  **`devops`** owns the running deployment: it deploys, switches the dev/prod version, rolls back
  and cleans up, one live deployment task per chat, and proves the live runtime from outside the
  process it restarted.
  A role is its persona and its tool list, not a request in the brief: the orchestrator has no
  shell but does carry `write`/`edit` (a small self-evident change is its own to make; a change
  whose proof is a command's output still goes to a role that can run one), and research has no
  shell. **`gatherer`** (`CONTEXT`) is reconnaissance for the root agent: read/grep/glob/bash with
  no write or edit tool; it maps the current architecture and algorithm and returns one
  `file:line`-cited report, so the root designs from the report instead of filling its own context
  with the reading. New chats default to the architect; `standard` stays in the picker as the
  hands-on escape hatch. The kit's role-specific tools gate on the same id (`papers_*` research).
  Delegation is one level deep: the root agent starts specialists with the native `subagent` tool,
  and a child specialist does not start another agent.
  **`tester` is the independent tester**: it gets the original requirement and checks the same
  build, without fixing product code; it records observations, and each explicit criterion needs
  its own. It writes a repeatable test only when the check is worth keeping, not for every request.
  Its check does not replace the owner's acceptance.
- **`@cc/dsh-papers`** — the literature-research tool family: `papers_search` across arXiv
  and Hugging Face, `papers_trending` for the HF daily list, and `papers_download` to save an
  arXiv PDF under `.dsh/papers/` with a `pdftotext` extraction. No API key; one source can
  fail while the other returns results.
- **`scripts/provision-tools.mjs`** — installs or reports the external binaries the features
  use (RTK, code-skeleton-mcp, Marp CLI, Mermaid CLI, D2, impeccable) and detects the OS ones
  (Chrome, ffmpeg). `install.sh` runs it with `--apply`; `make provision` reports,
  `make provision-apply` installs. Every tool is optional — its feature degrades and says so —
  which is why silence about it was a defect. `make design-audit` runs the pinned impeccable UI detector over `plugins/workspace-plan/client.js` and `mobile/client.js` and prints one JSON document; it is deliberately NOT part of `make verify`, which must stay offline.
- **`@cc/dsh-research-first`** — refuses to create a NEW file in a session that has read
  nothing current: it observes `web_fetch`/`web_search` results, gates new-file writes, names the
  exact next step in the denial, and offers `research_waive` for an offline machine. Memory is a
  prior, not a source; the gate makes that true. Edits to existing files are never blocked.
- **`@cc/dsh-rtk`** — command-aware shell output, compressed where it enters the context. RTK
  (rtk-ai/rtk) rewrites the command upstream; since this harness's `tools/pre-execute` cannot
  rewrite arguments, the plugin uses `tools/post-execute` and pipes an oversized result through
  `rtk pipe -f <filter>` before the model reads it. Conservative by construction: only a single
  simple command whose filter actually shrinks the text, and every replacement carries a banner
  naming the filter and how to get the full output back. Works with rtk absent — the prompt
  section says so and the listener no-ops.
- **`@cc/dsh-outline`** — a table of contents for a source file, before the file is read. The
  `outline` tool runs `code-skeleton-mcp outline` (tree-sitter WASM grammars committed inside
  that package: JavaScript, TypeScript, TSX and Python; Go reports types only; no network) and
  returns the file's symbols with their line ranges, signatures and first-line docstrings —
  never the bodies. Measured 2026-11-17 on the former `plugins/orchestrator/orchestrator.mjs` : 83 148 B →
  4 791 B (−94.2 %, ~0.4 s), and the same call twice returns the same bytes. The section
  teaches the pairing:
  outline an unfamiliar file first, then `read` only the range of the symbol that matters. It
  is mounted on the HOST row, so the root and all presets get it. With the binary
  absent no tool is registered and the section says `outline unavailable` and where it looked.
- **`@cc/dsh-run-code-projection`** — bounds what one large tool result costs the step, for
  `run_code`, `read`, `bash`, `web_fetch`, the Hindsight pages, `grep`/`glob`/`outline` and
  `task_list`. A program that prints a report, a whole file or a whole page hands the model
  tens of kilobytes in one `tool/result`, and every later step re-sends them. On the same `tools/post-execute` seam RTK
  uses, a result above 8 KiB becomes a banner, its first 3 KiB, its last 1.5 KiB, the elided byte
  count, and the exact path of the full text written inside the session workspace — so the middle
  is one `read` away instead of on every request. Errors, media, short results, already-projected
  text and a result another policy replaced pass through untouched, and a failed write returns the
  original result with one log line.
- **`@cc/dsh-read-once`** — a repeated read of an unchanged file costs one line instead of the
  body again. On the same `tools/post-execute` seam, a `read` whose path AND content this
  session already received becomes one line naming `<cwd>/.dsh/spill/read-once-<hash>.txt`,
  written before the line is returned; the first read, a changed file, an error, a read of a
  spill file and a session without a workspace are untouched. Measured 2026-11-23..30: 951 of
  1 441 `read` calls re-read a path the session already had, 7,3 MB of output. The row must stay
  AFTER `run-code-projection`: a listener registered later sees the raw result and leaves the
  short line alone. `maxEntries` (64) and `maxTextBytes` (4 MiB) bound the memory.
- **`@cc/dsh-skill-evolve`** — makes the skill library grow instead of rot: `skill_evolve`
  writes a validated `SKILL.md` under `$DSH_HOME/skills` (keeping the previous body under
  `.history/`, and refusing to overwrite a human-authored skill without explicit consent),
  `skill_inventory` reports what is there, `skill_grow` finds duplicate clusters and can archive
  the losers, `skill_forget` archives one skill while keeping its bytes. This is SkillClaw's
  useful half — evolution and dedupe over SKILL.md — with no proxy, no Python and no second
  process: the harness's own `skill-filesystem` provider already discovers the result live.

**Third-party add-on: Hindsight memory.** `@vectorize-io/hindsight-coding-agents@0.8.2`
is installed separately by its own command (`npx @vectorize-io/hindsight-coding-agents install dsh`),
not from this repository, and is therefore not one of the 20 packages. It writes a
row into `$DSH_HOME/cordis.patch.yml` (the home layer, shared by every profile) and a
companion skill into `~/.agents/skills/hindsight-coding-agent`. Its settings live in
`~/.hindsight/coding-agent.json`; this machine's file is enabled with `serverMode: daemon`
at `apiPort: 18888` and is backed by a running local daemon using the native DeepSeek
provider. The daemon is a separate process, not auto-started by DSH; start it with the
command in `rules/DEPLOYMENT.md` §1.1, or point the config at Cloud/self-hosted. Hindsight
tools register at DSH boot, so restart DSH after changing the config. `kit-update` preserves
the home row and repairs the installer's footer, but does not configure Hindsight; the row
survives a kit convergence by design.

**Opt-in code search: Serena + Octocode, one repository at a time.**
`profile/code-search.mcp.json` is a workspace **pack**, not a home-layer row: it mounts
Serena 2.1.0 (symbolic navigation) and Octocode 0.29.2 (semantic / AST / graph retrieval)
plus one static routing section and a hooks bridge, and is generated into
`.dsh/code-search.patch.yml` for one checkout with
`node scripts/dsh-mcp-sync.mjs --spec profile/code-search.mcp.json --project "$PWD" --out .dsh/code-search.patch.yml --apply`.
Pass it at launch (`dsh web --patch .dsh/code-search.patch.yml`) and restart to change it;
`./start.sh` forwards no extra patch argument. Both servers are read-only by construction
(Serena's `fixed_tools`; Octocode's guard refuses `rewrite`/`update_all`), every role on
that instance gets the same tools, and Octocode needs an explicit `octocode index` per
revision (10m32s for 147 files, measured). Adoption so far is **partial** — Serena was
called, Octocode was never called, and the enhanced arm spent more prompt tokens — so this
kit makes **no efficiency claim**. Runbook: [§1.2 of rules/DEPLOYMENT.md](rules/DEPLOYMENT.md);
evidence: `reports/code-search/report.md`, a local report (the whole `reports/` tree is gitignored).

**Prompt, skills and model policy are now deployment surfaces.** The harness still owns the
persona and the request pipeline, but this kit deliberately adds personas and a root/child
delegation policy in its role presets, plus nineteen runtime skills (`@cc/dsh-skills`). This is
a change from the earlier "no plugin contributes prompt text" stance;
`rules/DEPLOYMENT.md` §2 states the policy and the seams, and the model route still offers what
the profile configures.

## Plugin list

Clone this repo on a new machine, run `./install.sh` (or `install.ps1` on
Windows), and `dsh web` is up with the same pinned harness version and the same
plugins.

```bash
git clone https://github.com/VanUST/dsh-vanust.git
cd dsh-vanust               # the repository is dsh-vanust; the kit it contains is dsh-kit
./install.sh          # or: powershell -ExecutionPolicy Bypass -File install.ps1
```

**What a clone alone gives you, stated exactly.** Everything the deployment
installs is in the repository: the tarballs of the 20 packages, the canonical profile, the
procedure and the pinned version in both installers. Every package's source is here too, under
`plugins/` and `mobile/`. Two things come from
outside it, and both are steps the installer performs rather than files a clone could
carry: the harness itself (`npm i -g @deepseek-ai/dsh@0.2.2-rc.5`, so npm must be
reachable) and your API credentials (per machine, configured at first run — never in
the repository). The kit's own checks read the checkout only, so they run on a fresh
clone with nothing else installed.

```
dsh-kit/
├── install.sh / install.ps1   # fresh-machine setup (Node check → pinned dsh → profile → plugins → procedure)
├── start.sh / start.ps1       # easy startup: dsh web --port 3080
├── Makefile                   # `make usage`: analyse the newest usage export and open the report;
│                              #   `make usage-gate`: fail when the peak share or the retired-name
│                              #   premium exceeds its cap
├── scripts/usage-analytics.mjs # DeepSeek usage export → peak/cache/agent-hour analytics (md, json, html),
│                              #   with --gate for a spend threshold and --retired-rate for prices the
│                              #   current card no longer carries
├── scripts/session/            # what the harness's own session logs say: session-report.mjs (one
│                              #   session), extract-corpus.mjs + analyse-corpus.mjs (`make
│                              #   session-analysis`: every session, in seconds per question)
├── scripts/kit-update.mjs     # update path: hash drift check + convergence for an existing machine
├── scripts/ledger/            # readers for the old journal and server commands, and `make cases`
├── plugins/inventory.json     # the shipped plugin set (the source of truth)
├── plugins/*.tgz              # archives of current packages; an old localPin archive stays
│                              #                  here for an existing profile's file: link, not installed
├── dist/plugins/*.tgz         # packer output; a package's current archive, plus a localPin
│                              #                  archive when inventory points under dist/plugins/
├── plugins/notify/            # source of @cc/dsh-notify (desktop notifications; packed above)
├── plugins/project-rules/    # source of @cc/dsh-project-rules (one frozen rules section; editor source included in workspace-plan)
├── plugins/host-kit/          # shared host-adapter library (not a plugin)
├── plugins/workspace-plan/    # source of @cc/dsh-workspace-plan (Plan panel, events, topic tree)
├── plugins/godot-mcp/         # source of @cc/dsh-godot-mcp (packed into its tarball above)
├── plugins/skills/            # source of @cc/dsh-skills (nineteen runtime skills)
├── plugins/role-model/        # source of @cc/dsh-role-model (role route + quota fallback)
├── plugins/proof-guard/       # source of @cc/dsh-proof-guard (test-file PROOF header)
├── plugins/papers/            # source of @cc/dsh-papers (arXiv/HF search, trending, PDF text)
├── mobile/                    # source of @cc/dsh-phone (phone connection and QR pairing)
├── plugins/rtk/               # source of @cc/dsh-rtk (rtk binary discovery + post-execute output seam)
├── plugins/outline/           # source of @cc/dsh-outline (outline tool over code-skeleton-mcp + its prompt section)
├── plugins/skill-evolve/      # source of @cc/dsh-skill-evolve (SKILL.md write/version/dedupe/archive)
├── plugins/research-first/    # source of @cc/dsh-research-first (new-file gate on current docs)
├── profile/                   # canonical web profile: package.json (no deps) + cordis.patch.yml
├── scripts/rtk-selftest.mjs   # runs real repo commands through the rtk filter and prints the savings
├── scripts/session-store.mjs  # boot guard: quarantines session logs the OS refuses (an unreadable one hides ALL history)
├── rules/DEPLOYMENT.md        # operating this machine: install, update, checks, troubleshooting ($DSH_HOME/DEPLOYMENT.md)
├── scripts/pack-plugin.mjs    # repack an in-repo plugin with a version bump and one tarball left behind
├── scripts/check-portability.mjs  # platform, packaging and inventory checks
├── scripts/check-documentation.mjs # the pin, the named scripts and the plugin set
├── docs/GUIDE.md              # how to work here: layout, tools, presets, deployment, verification, traps
└── docs/                      # durable contracts (GUIDE, ARCHITECTURE, TERMINOLOGY)
```

**Machine-local, never synced:** `$DSH_HOME/sessions`, `$DSH_HOME/storages`,
`.credentials.yaml`, `settings.yaml`, `node_modules`. The harness treats
session files as version-0 format with no compatibility promise — keep them
per-machine (see `rules/DEPLOYMENT.md` §3).

**Plugins** are installed by `install.sh` and `install.ps1` from the 20 current archives listed by
`scripts/lib/plugin-archives.mjs` across `plugins/` and `dist/plugins/`. The old archives named
by `localPin` in `plugins/inventory.json` — one path or an array of paths, each a bare filename
under `plugins/` or a `dist/plugins/...` path — stay at the paths it records for an existing
profile's `file:` links; the installer excludes every listed path, and the packer does not remove
them. `retiredLocalPins` is different: the 11 listed packages and their 15 archives were removed
from the repository, and the list keeps the exact old `file:` paths used to recognise and remove
those dependencies in earlier profiles. It is not an installation list. The installers refuse a
missing current replacement, any other duplicate archive name or any other second version of one
package; there is no automatic fallback.

**Keeping an installed machine current** is `scripts/kit-update.mjs`, which
compares the kit's artifacts by content hash against a machine record
(`$DSH_HOME/.dsh-kit-state.json`), writes the drifted profile files and procedure,
reinstalls the drifted tarballs with the pinned pnpm, and installs the pinned
harness when it differs:

```bash
node scripts/kit-update.mjs --check            # report drift, change nothing
node scripts/kit-update.mjs --check --fetch    # same, after asking git for new commits
node scripts/kit-update.mjs --apply            # converge this machine, then record it
```

A normal launch also checks: the installed `dsh` wrapper (`scripts/dsh-wrapper.sh` on
Linux, `scripts/dsh-wrapper.ps1` on Windows; `./start.sh` starts it) applies local drift before
boot when the profile port is free, with no question. Both wrappers verify the result before booting;
a live server is a human decision: Linux refuses and names `dsh web --restart`, Windows asks
before stopping it. `DSH_KIT_BOOT=0` skips convergence.

`kit-update.mjs` is the update path for a machine that is already installed —
including one where a plugin was added to the kit after that machine was set up
(see `rules/DEPLOYMENT.md` §3). Its one rule to know: **bump a plugin's version before
repacking it.** pnpm resolves a `file:` dependency by its path string, so a
tarball that keeps its filename is served from the profile's lockfile snapshot;
the updater drops that lockfile and verifies the installed bytes against the
tarball, so this case is reported rather than passing silently.

`plugins/inventory.json` names each plugin's packing entry point; every shipped plugin is
in-repo and packed with `node scripts/pack-plugin.mjs --dir plugins/<name>`, which bumps the
patch version, packs, leaves one tarball behind and prints the sha256.

**Reviewing this kit.** The reviewable units, and where they are. The machine this was
verified on and the procedure for reproducing that verification are `rules/DEPLOYMENT.md`.

- **Plugin source** — `plugins/<name>/` and `mobile/`;
  `plugins/inventory.json` is the set.
- **Working guide** — [docs/GUIDE.md](docs/GUIDE.md): the current entry for a session and the owner
  (the plan's summary screen, sources of work, boundaries, continuation, independent checks, the `How it works`
  duty). The previous version's repository map, presets, deployment and traps are archived below;
  shared rules live in [AGENTS.md](AGENTS.md). It is the page a session reads before changing
  anything.
- **Durable contracts** — `docs/ARCHITECTURE.md` (boundaries, invariants and the decisions that
  constrain work), `docs/TERMINOLOGY.md` (the words). `docs/analysis/` holds the design record per
  initiative and `docs/cases/` the observed acceptance cases. Runtime records (dated audits, handoffs, proofs, plans) are not
  kept in `docs/`: their evidence lives in those two stores, in `reports/`, or in git history.
- **Enforcement** — `node scripts/check-portability.mjs` (platform + packaging + plugin
  inventory) and `node scripts/check-documentation.mjs` (the pin, the named scripts, the
  plugin set). `make verify` runs them, together with the schema, context-budget, glossary
  and session-identity checks; all of those READ the tree.
- **The tests that run it** — `make test` runs every plugin test file through `node --test`
  (then the tests under `scripts/test`), then every acceptance test under `tests/`, and then
  every `scripts/*-proof.mjs`, one process each, stopping at the first failure with exit 1. The
  acceptance group is reported separately because its author is a different seat from the
  implementer, and a missing or empty `tests/` refuses the run rather than shrinking the gate.
  `make test ONLY=notify` runs the paths containing that word. There is no root
  `package.json` and no test framework to install: the runner is `scripts/test-all.mjs` and the
  tests are plain `node:test` files.
  A test exists only where one was asked for and the behaviour is non-trivial; what proves a
  change is still running the product and quoting what it produced. `rules/DEPLOYMENT.md` §4
  is the same pair with the details.

**Upgrades:** the harness is pre-1.0 and breaking changes are policy. Install the
candidate and rebuild the plugins against its checkout first:
`npm i -g @deepseek-ai/dsh@<candidate>`, then `node scripts/pack-plugin.mjs --dir plugins/<name>`
for each plugin, and only then touch the live profile. Details: **`rules/DEPLOYMENT.md`**
§3–4 (the short version).

**Versions:** harness pin `0.2.2-rc.5` · Node ≥ 24 · pnpm 11.7 (corepack).

**License:** MIT (see `LICENSE`); third-party attributions in `NOTICE`.
