---
id: TASK-023
kind: task
title: "Cache the session list summaries so journals are not re-read"
status: done
revision: 6
createdAt: 2026-12-10T17:48:24.073Z
updatedAt: 2026-12-11T08:40:57.046Z
boardId: task-mxhuow59-fez3pe
chore: true
choreReason: "The session list re-reads and re-inflates every one of 1,672 journals (2.6 GB) on each call — 370 GB read since boot — and it is slowing the whole machine; this is the installed harness package, not a kit rule."
nonScope: ["No change to the kit, the profile, the state views or the taskboard", "No restart of the live server", "No deletion or archiving of session journals"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["grep 'from \"node:fs' in dsh-session-query/lib/index.js → no match; listSessions only calls persistence.list()", "chain proven by line numbers: list.js:126 → session-query 1119/95/285 → jsonl backend listArtifacts 3110 → readGenerationHeader 3148 → readFirstZstdLine 3386 (open + read 8192)", "the follow-up row patched the jsonl backend and measured: second pass 0 opens, 47 KB instead of 18.6 MB"]
resultSummary: "The diagnosis that redirected the fix: the session-query package opens no journals; the reads live in dsh-session-persistence-jsonl (readGenerationHeader → readFirstZstdLine). The cache was implemented there in the follow-up row with measured savings."
role: DEVOPS
scope: [/home/iustimov/.npm/node/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/dsh-session-query/lib/index.js, "a copied sessions directory under /tmp for the proof"]
---

Stop the session list from re-reading every journal on every call. Patch the installed session-query provider so each journal's summary is cached by (path, mtime, size) and only a changed journal is read again, keep the list output identical, and prove both facts: an instrumented second call opens no journal, and a touched journal is re-read. Measure the wall time and bytes read before and after on a copy of the real sessions directory, and name the restart that makes the patch live.
