---
id: TASK-024
kind: task
title: "Cache journal headers in the jsonl persistence backend"
status: done
revision: 6
createdAt: 2026-12-10T17:53:59.762Z
updatedAt: 2026-12-10T18:05:56.298Z
boardId: task-mxhuw36y-aqoihk
chore: true
choreReason: "The session list re-reads every journal header on each call (1,419 of 1,672 opened in 10 s, 370 GB read since boot); the read lives in the jsonl persistence backend, which the previous row named as the wrong layer."
nonScope: ["No change to the controller, the query engine, the kit or the profile", "No journal deletion or archiving", "No restart of the live server"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["strace on a 2314-journal copy: patched two passes = 2314 opens (second 0); unpatched two passes = 4628 (second 2314); all four runs return sha256 539a643f… over 2314 records", "real directory, fresh process: first pass ~18602140 B / 1829 ms, second pass ~49237 B / 583 ms; three runs, same sha each time", "mutation proof: a new journal and a touched journal both re-read; patched second pass sha equals an unpatched fresh run (47bf7325…), count 2315", "cache bound 4096 header entries; patch is three insertions in dsh-session-persistence-jsonl/lib/index.js (sha256 69efef5f… → b0168f17…); live server PID 3573320 untouched"]
resultSummary: "The session list no longer re-reads unchanged journals: the jsonl persistence backend caches each journal's generation header and format status keyed by the file revision (dev, ino, size, mtimeNs, ctimeNs), bounded to 4096 headers. A second consecutive list opens no journal and reads ~47 KB instead of ~18.6 MB; a new or touched journal is re-read and the output stays byte-identical."
role: DEVOPS
scope: [/home/iustimov/.npm/node/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/dsh-session-persistence-jsonl/lib/index.js, "a copied sessions directory under /tmp for the equality proof"]
---

Make the session list stop re-reading unchanged journals. In the jsonl persistence backend, cache the generation header and format status per journal keyed by the file revision (dev, ino, size, mtimeNs, ctimeNs), consult it after one stat and skip opening the file when the revision matches; keep the cache bounded to headers only. Prove: a second consecutive list opens no journal, the output equals the unpatched module on a copied directory, a touched journal is re-read, and measure the bytes and time saved over the real directory with a fresh node process.
