---
id: TASK-335
kind: task
title: "R-CHATLOAD: compact state-feed injection + session cache size in profile (kit-side wins)"
status: cancelled
revision: 5
createdAt: 2026-12-15T14:45:51.580Z
updatedAt: 2026-12-15T15:04:49.382Z
acceptance:
  - text: "read the installed harness code for `dsh-session-query` (`preparedSessionCacheSize`, config.ts:12 / index.ts:122-124) and determine how it is configured (a plugin config entry in the kit profile mirror profile/cordis.patch.yml or a harness setting). If the kit profile can set it, set it to 32 in profile/cordis.patch.yml (and keep the mirror/installer consistent on the next apply); if the value is hardcoded in the installed harness package, do NOT edit the installed harness — report the exact pla"
    done: false
  - text: "kit-side win: the state-feed injection is huge (L1 includes the full architecture document; every agent/created gets L1 and every step may get L2, so each session log carries many large copies). Make the injected state compact: keep counters, open work list (ids + short titles), the 3–5 most useful pointers (state/views/digest.md, plan.md, coverage) and drop the long architecture text from the injected message; keep the injection semantics (L1 once per agent, L2 only when the hash changes, tool"
    done: false
  - text: "verify: `node --test plugins/state-feed/test/*.test.mjs` passes; `node scripts/check-file-size.mjs` exit 0; if profile changed, run `node scripts/kit-update.mjs --check --json` and quote (do not apply/restart); NEVER touch/stop :3080/:3081/:3082; repack state-feed (new version quoted); report SHORT ≤20 lines with before/after message bytes and what remains harness-side (page size, client render, cache) for the owner"
    done: false
boardId: task-mxotcmr2-i6meq2
nonScope: ["no edits to installed harness packages under ~/.npm/node/lib or ~/.npm/dsh/profiles/web/node_modules", "no edits outside plugins/state-feed/ and profile/cordis.patch.yml", "no restart/stop of :3080/:3081/:3082, no kit-update --apply, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: d8cb1c16-fe4a-4535-969e-d2cb52ee5b5d
preset: backend
reqIds: [R-CHATLOAD]
role: BACKEND
scope: [plugins/state-feed/, profile/cordis.patch.yml]
sessions:
  - sessionId: d8cb1c16-fe4a-4535-969e-d2cb52ee5b5d
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T14:45:17.375Z
---

Optimise chat load latency (R-CHATLOAD) from the kit side per the investigation: set `preparedSessionCacheSize` to 32 in the kit profile if that config is reachable from profile/cordis.patch.yml (otherwise report the exact harness one-line change), and make the state-feed injected state compact (drop the full architecture text; keep counters, open-work summary and pointers; preserve L1-once-per-agent / L2-on-hash-change semantics) so session logs and pages shrink. Update tests, measure before/after bytes, quote commands and exit codes. Short report.
