---
name: "run-isolated-dsh-headless-benchmark"
description: "Run a fair DSH headless tool comparison without touching live web: pin repository bytes, enable the headless-disabled credential store in an isolated home, prove request-header tools, and measure appended zstd usage."
metadata:
  evolvedFrom: "task-mwbw9fvd-jx4awm baseline real-agent benchmark, 2026-11-11; reports/code-search/{report.md,commands.md,baseline/measurements.json}"
  evolvedAt: "2026-11-11T09:38:24.697Z"
---

# Run an isolated DSH headless benchmark

Use when comparing real agent tool arms while `dsh web` is live. This prevents three measured failures: concurrent checkout edits invalidate fairness, headless exits `MISSING_CREDENTIAL` even when `$DSH_HOME/.credentials.yaml` exists, and a one-frame zstd reader drops most usage.

1. Pin BOTH arms to one archive, not the dirty working tree:

   ```bash
   mkdir -p reports/<bench>/repository
   git archive HEAD | tar -x -C reports/<bench>/repository
   git rev-parse HEAD > reports/<bench>/repository-revision.txt
   ```

   Hash every file before and after each arm. Store each task prompt verbatim and hash it; a compare command must refuse different bytes, prompts, task order, or actual model route.

2. Copy the headless profile into an isolated home. Never install into the live web profile or restart it:

   ```bash
   mkdir -p reports/<bench>/dsh-home/profiles
   cp -a "$HOME/.npm/dsh/profiles/headless" reports/<bench>/dsh-home/profiles/headless
   ln -sfn "$HOME/.npm/dsh/.credentials.yaml" reports/<bench>/dsh-home/.credentials.yaml
   ```

3. The shipped `@deepseek-ai/dsh-headless` bundle sets `credentials.disabled: true`. A symlink alone therefore does not work: every task exits 1 before usage with `llm-deepseek: no API key`. Enable the provider in a SHARED overlay used by both arms, and pin the same model there:

   ```yaml
   - id: credentials
     name: '@deepseek-ai/dsh-credentials-local'
     disabled: false
   - id: agent-default-model
     name: '@deepseek-ai/dsh-agent-default-model'
     config:
       provider: deepseek-official
       model: deepseek-flash
       reasoningEffort: high
   ```

4. Launch the real Node entry with `DSH_HOME=<absolute isolated home>` and `DSH_KIT_BOOT=0`, cwd set to the archived repository, and pass the prompt on stdin. `DSH_KIT_BOOT=0` is required because this machine's `dsh` wrapper otherwise runs kit convergence. Run the multi-minute driver as a managed background job and keep its log inside the workspace.

5. Treat availability as proven only by a completed session's `request/header` event at `data.header.tools`; config files and MCP lists are not proof. For an enhanced arm, require a separate proof log plus exact tool names before starting, then recheck every enhanced task header. Provider/model come from `request/context`; reasoning effort and max tokens are in `request/header.data.header.config`.

6. Measure each copied session with the CLI decoder:

   ```bash
   zstd -dc path/to/session.v4.jsonl.zstd
   zstd -lv path/to/session.v4.jsonl.zstd  # independent frame-count evidence
   ```

   Do not use one `zstdDecompressSync(readFileSync(...))` call for an appended session. Sum `assistant/message.data.usage`: fresh=`inputTokens`, cached=`cacheReadTokens`, prompt=fresh+cached, output=`outputTokens`. Count `tool/call`; compute wall from `turn/start` to final `assistant/message`. Score the final text in `assistant/message.data.message.content`, not reasoning traces.

7. Report exact schema JSON bytes separately from tokens. First-request prompt includes system+runtime+task+schemas, so label it setup cost, not pure schema tokens. Keep installation/indexing/warmup time separate from per-task savings. With one run per task, fixed order and shared provider cache, report descriptive evidence only.

Working implementation and raw evidence: `task-mwbw9fvd-jx4awm`, `/home/iustimov/dsh-kit/scripts/session/code-search-benchmark.mjs`, `/home/iustimov/dsh-kit/reports/code-search/report.md`. Baseline: three exit-0 runs, 183-frame impact log, 46 requests and complete usage; enhanced refusal without proof exits 2 and creates no manifest.
