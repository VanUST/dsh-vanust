---
id: TASK-333
kind: task
title: "R-CHATLOAD investigation: why chats load ~10 s; measure and propose the fix"
status: cancelled
revision: 5
createdAt: 2026-12-15T14:37:56.813Z
updatedAt: 2026-12-15T14:58:48.204Z
acceptance:
  - text: "the report names where the time goes when a chat opens in the DSH GUI (http://127.0.0.1:3080): the load path (API route / client / kit plugin hooks), measured numbers (ms, payload bytes, event counts, session file sizes), the slowest step and why, with file:line; distinguish harness code (installed checkout /home/iustimov/.npm/node/lib/node_modules/@deepseek-ai/dsh/) from kit plugins (plugins/*)"
    done: false
  - text: "quantify candidates from the real data: size and event count of the current chat and the largest chats under the DSH home sessions; biggest messages (tool results, injected STATE blocks from state-feed, reasoning); time to read/parse the session file and to render; any per-chat work that is repeated or N+1 (listing sessions, loading all history, reading records); a simple timing probe (node/curl) with its output and exit code"
    done: false
  - text: "proposals ranked by expected gain with risk: what to change (kit plugin file(s) or harness config/plugin), how to measure before/after; no edits; SHORT report ≤30 lines with the numbers table and the one recommended fix"
    done: false
boardId: task-mxot1z9w-3o0qif
chore: true
choreReason: "Owner asks to find why chats load slowly (up to 10 s) and how to optimise; read-only investigation first."
nonScope: ["no code edits", "no restart or stop of :3080/:3081/:3082, no kit-update, no commit", "no changes to the DSH home data"]
owner:
  kind: agent
  label: CONTEXT
  sessionId: 479841ca-f309-4e75-ae22-d6feddfaff9c
preset: gatherer
reqIds: [R-CHATLOAD]
role: CONTEXT
scope: ["investigation: chat open latency in the DSH GUI (read-only)"]
sessions:
  - sessionId: 479841ca-f309-4e75-ae22-d6feddfaff9c
    label: CONTEXT
    role: CONTEXT
    status: sleeping
    createdAt: 2026-12-14T08:43:12.964Z
---

Investigate why opening a chat in the DSH GUI takes up to ~10 seconds (R-CHATLOAD): trace the chat-open load path in the installed harness and the kit plugins, measure with real data (session file sizes/event counts, largest messages, timings), find the slowest step with file:line, and report ranked optimisation proposals with expected gain, risk and a before/after measurement plan. Read-only.
