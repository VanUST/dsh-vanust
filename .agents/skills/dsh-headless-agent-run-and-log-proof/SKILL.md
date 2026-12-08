---
name: "dsh-headless-agent-run-and-log-proof"
description: "Run a real DSH agent task headlessly (for benchmarks or tool proofs) and prove from the session log which model and tools it got; includes the credentials overlay the headless profile lacks and the plugin-activation traps."
metadata:
  evolvedFrom: "task-mwbw9fmt-speqo9 (Serena + Octocode integration), 2026-11-11: headless runs session-50a2c4a1 / session-3667e5f8; MISSING_CREDENTIAL on the first attempt; two silently inactive plugin entries."
  evolvedAt: "2026-11-11T09:38:17.229Z"
---

# Run a real DSH agent headlessly and prove its model/tools from the log

Use when you need an actual agent turn (benchmark arm, MCP tool proof, prompt-section proof)
without driving the browser: `dsh headless` boots the headless profile, answers one task, prints
the final message, and writes a normal session log.

## 1. The headless profile has no credential row

The `web` profile mounts `@deepseek-ai/dsh-credentials-local`; `headless` does not, so a run fails
with `MISSING_CREDENTIAL: llm-deepseek: no API key …` even though the GUI works. Add an overlay
(a shared path, NOT `/tmp` — a delegated child's `/tmp` is a private tmpfs):

```yaml
# reports/<task>/headless-credentials.patch.yml
- insert:
    - id: credentials
      name: '@deepseek-ai/dsh-credentials-local'
```

The row reads the existing `$DSH_HOME/.credentials.yaml`; nothing is copied and no secret is printed.

## 2. Run the task

```bash
cd <workspace> && dsh headless \
  --patch reports/<task>/headless-credentials.patch.yml \
  --patch reports/<task>/<pack>.patch.yml \
  "the exact task text" > reports/<task>/evidence/headless.out 2> reports/<task>/evidence/headless.err
echo "exit=$?"
```

`--patch` is repeatable and applies after the profile layer. The task text must be IDENTICAL
across arms; only overlays differ.

## 3. Prove the model and the exact tool list from the session log

Session files are multi-frame zstd; `zstd -dc` (the CLI) decodes every frame, Node's
`zstdDecompressSync` returns only the first.

```bash
LOG=$(ls -td $DSH_HOME/sessions/<slug>/*/ | head -1)   # slug like --home-user-workspace--
zstd -dc "$LOG/session.v4.jsonl.zstd" > /tmp/s.jsonl
```

- model: the `request/context` event's `data.model` (e.g. `deepseek-flash`);
- tools offered: `request/header` → `data.header.tools[]` is an array of OBJECTS — use
  `t.name`, not `startsWith` on the element;
- system prompt: the `system/message` event's `data.message.content[].text` — search it for the
  prompt section you expect (a section can be declared and still not be there).

Write the excerpt (model, tool names, section presence) next to the run log as the proof.

## 4. Plugin activation traps (each cost a rerun here)

- A plugin mounted as its own file (`name: /abs/path/plugin.mjs`) that throws during load does
  NOT fail the boot: stderr says `dsh: warning: 1 entry did not activate` and
  `<id> (file:///…): failed to import|Error: …`. Always `node --check <plugin.mjs>` first and
  `grep 'did not activate' stderr` after, or you will "prove" a feature that never loaded.
- Cordis requires injection: touching `ctx.systemPrompt` without
  `export const inject = ['systemPrompt']` throws `cannot get property "systemPrompt" without
  inject`. With the injection declared the plugin waits for the service.
- A `*/` sequence inside a JSDoc comment (easy when writing `mcp__serena__*` + `/` + text)
  terminates the comment and produces `SyntaxError: Unexpected token '*'` at load.

## 5. Shell trap that wasted 10 minutes

Never put backticks inside a double-quoted `bash -c "node -e \"…\""` string: the shell runs the
backticked command and substitutes its output into the source (here it launched `octocode index`
and corrupted the script with ANSI bytes). Use the `edit`/`write` tools for text that contains
backticks, or single-quote the whole shell argument.

## 6. Keep artifacts where the other agent can see them

Write overlays, run logs and excerpts into the workspace (e.g. `reports/<task>/evidence/`, which
is gitignored in dsh-kit) rather than `/tmp`, and hand off: overlay path, credentials overlay
path, run command, model, proof file paths, and the exact tool names you measured.
