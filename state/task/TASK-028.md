---
id: TASK-028
kind: task
title: "E-W1: tolerant read of unknown keys"
status: done
revision: 6
createdAt: 2026-12-11T08:41:41.486Z
updatedAt: 2026-12-11T08:44:19.915Z
boardId: task-mxiqljbs-dq2z9h
chore: true
choreReason: "OWNER-ADDENDUM E-W1: a newer record blocks an older reader (the live quoteHash crash this session); the read path must warn on unknown keys while writes stay strict, so a shape change no longer needs a restart before the first close."
nonScope: ["No analysis_schema tool (a second file; a later row)", "No change to the write validation, the mask, the basis rules or the debt", "No other plugin, no docs"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["probe on a copy of the live record (/tmp/ew1, rev 23): read ok true with 2 unknown_key warnings (futureField, requirements[0].futureBasis); check ok true with the same findings; strict validator ok false with 'unknown top-level key \"futureField\"'; tolerant ok true", "write with the same key: ok false code invalid_record, bytes unchanged (sha256 equal), rev still 23", "close-guard on traced tasks task-mxho9rbk-ixrhwf, task-mxho9k2w-9ppp4o, task-mxhoum9l-1slmu1 → ok true traced true", "node --test plugins/analysis/test/*.test.mjs → 71 pass, 0 fail, EXIT 0", "live record untouched: rev 23, mtime 2026-12-10 20:31, unknown_key 0"]
resultSummary: "E-W1 read tolerance: an unknown key on the read path is a named warning instead of invalid_record (read, list, check, the close-guard and the projections), while every writer still refuses the key and leaves the bytes unchanged. Proven on a copy of the live record and by the 71-test plugin suite."
role: BACKEND
scope: [plugins/analysis/store.mjs]
---

Make the Analysis Record readable forward: on the read path, unknown keys become named warnings instead of invalid_record, so an older reader (and the close-guard) can still read a record written by a newer shape; keep every write strict, refusing an unknown key without touching the bytes. Prove both on a copy of the live record: it reads with the warning and analysis_check reports it, a write with the same key is refused, and the plugin suite stays green.
