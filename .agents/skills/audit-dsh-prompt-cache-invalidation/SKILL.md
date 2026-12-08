---
name: "audit-dsh-prompt-cache-invalidation"
description: "A DSH model quota burning far faster than the work: find the system-prompt section that re-renders mid-turn, quantify the re-billed context from session logs, and freeze it per turn."
whenToUse: "Use when token spend or a 5-hour quota collapses unexpectedly in a DSH session, or after changing anything that renders prompt text from live state."
metadata:
  evolvedFrom: "session 2026-11-09, tasks/3d df8c3329: 12.0M tokens, 5.0M fresh, 21/59 full misses; fix deployed as @cc/dsh-orchestrator 0.1.15"
  evolvedAt: "2026-11-09T13:08:28.397Z"
---

# Audit DSH prompt-cache invalidation from session logs

Use when a model quota disappears faster than the work justifies, or when "the same conversation suddenly costs 5-10x". Root cause on this deployment: a prompt section whose text is rebuilt from live state (taskboard roles, counters) rewrites the system prompt mid-turn, and the provider's prefix cache re-bills the whole context from the first changed byte.

## 1. Find the sessions that spent the tokens

```
ls ~/.npm/dsh/sessions/                       # --home-<user>-<workspace>--/<session-id>/
zstd -dc <session>/session.v4.jsonl.zstd | jq -r 'select(.type=="request/context") | .data.provider+"/"+.data.model' | sort | uniq -c
```

Per-call usage lives on `assistant/message` events: `data.usage.{inputTokens,cacheReadTokens,outputTokens,totalTokens}`.
`prompt = inputTokens + cacheReadTokens`; `inputTokens` is the uncached ("billed") part.

## 2. Classify misses vs system-prompt rewrites

A full cache miss is `cacheReadTokens <= 2000` on a call with a large prompt: both providers report ~1792 cached tokens for the fixed prefix and then nothing.
`system/message` events exist only for steps whose assembled system prompt changed. Key them by `turn/step` and join:

```
# per session: system re-render points
zstd -dc s.jsonl.zstd | jq -r 'select(.type=="system/message") | "\(.data.turn)/\(.data.step)"'
```

Measured 2026-11-09: 19 of 20 calls carrying a system re-render had cacheRead=1792; calls without one read 96K-313K from cache. If the two line up, the section churn is the cause, not the provider.

## 3. Where the churn comes from

`@cc/dsh-orchestrator` registers the root policy section with `text: () => [ROOT_POLICY, renderRoleCatalog(...), renderBoardDebt(...)].join()`. The catalog carries per-role task counts and active/sleeping status, so every `task_create`/`task_update`/`task_close`/`delegate_task` inside a turn changes the text. Child agents use the static `CHILD_POLICY` and show no churn (0 misses over 12 child sessions with 200+ calls).

## 4. Estimate the loss without guessing

```
for each call: delta = max(0, prompt_i - prompt_{i-1})
if cached <= 2000 and not first step of its turn: after += delta   # freeze makes the prefix match
else: after += inputTokens
```

2026-11-09 measurements: kimi-coding root sessions 16.6M -> 4.6M fresh (-72%); deepseek root sessions 56.4M -> 42.8M (-24%); children 0%. One kimi window (19 calls, 8 min) went 2.56M -> 0.53M.

## 5. The fix pattern

```
const rootText = freezePerTurn(renderRootText)          // memoises until freeze()
if (isRoot) agent.ctx.on('session/event', (session, event) => {
  if (session === agent.session && event?.type === 'turn/start') rootText.freeze()
})
agent.ctx.systemPrompt.section({ name, order, text: () => rootText.text() })
```

`turn/start` is appended by the agent loop before the first `preStep`, so the refresh lands before assembly. Freezing per turn removes every intra-turn rewrite; one miss per turn remains and is unavoidable when the board legitimately changed.

## 6. Deploy and verify

```
node scripts/pack-plugin.mjs --dir plugins/orchestrator      # bumps version, rebuilds the tgz
cd ~/.npm/dsh/profiles/web && corepack pnpm@11.7.0 add <new tgz>
diff -q plugins/orchestrator/orchestrator.mjs ~/.npm/dsh/profiles/web/node_modules/@cc/dsh-orchestrator/orchestrator.mjs
```

Profiles are composed at boot: restart `dsh web` or the running process keeps the old module. Verify afterwards by re-running step 2 on the next session: system re-renders should appear once per turn, not once per board write.

## Trap

`pack-plugin` deletes the previous tarball, so the profile's lockfile is instantly stale. Run the `pnpm add` of the new tarball in the same breath, or `pnpm` fails with `ENOENT ... 0.1.14.tgz`; fix package.json's spec to the new file before retrying.
