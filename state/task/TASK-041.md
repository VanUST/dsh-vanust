---
id: TASK-041
kind: task
title: "E-W2a: deltas and per-field refusals in the record store"
status: done
revision: 6
createdAt: 2026-12-11T09:03:05.288Z
updatedAt: 2026-12-11T09:04:39.690Z
boardId: task-mxird6lm-f8ziqb
chore: true
choreReason: "OWNER-ADDENDUM E-W2: an edit resends the whole requirement row through a patch, and one oversized field kills the record; deltas and per-field refusals are the fix, plus a dead 'critic' entry in the readOnly set."
nonScope: ["No analysis.mjs tool surface in this row (the delta tool is a following row)", "No change to limits' values, to the write mask or to the basis rules", "No docs, no repack"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["copy of the live record in /tmp, fresh process: same edit costs 776 bytes as a full row and 73 bytes as a delta; delta applied, rev 23 → 24, text kept, expectedRev not stored", "stale delta at rev 23 against a record at rev 24 → refused stale, file unchanged", "oversized field probe twice: invalid_record with exactly one finding (requirements[2].text limit_exceeded), file unchanged, rev still 24, record still readable", "readOnly set: reviewer/research/gatherer ok readOnly true; critic and tester no longer read-only", "live record untouched (sha 448c290e…, 48,617 B); node --test plugins/analysis/test/*.test.mjs → 71 pass, 0 fail, EXIT 0"]
resultSummary: "A requirement-row delta {id, fields, expectedRev} applies one change without resending the row: 73 bytes against 776 for the same edit, a stale revision refuses with the current rev and writes nothing, an oversized field refuses itself by name with the record intact, and the dead critic entry left the read-only set."
role: BACKEND
scope: [plugins/analysis/store.mjs]
---

In store.mjs: add the delta application for requirement rows ({id, ...fields, expectedRev}) that changes one field without resending the row, make an oversized field refuse itself by name while the record stays intact and readable, and drop the dead 'critic' entry from the readOnly set. Prove with payload sizes before and after the same edit and with one refusal per oversized-field probe; keep the suite green.
