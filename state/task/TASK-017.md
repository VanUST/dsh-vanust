---
id: TASK-017
kind: task
title: "Owner write door: a full patch, and the R-SEAT criteria ready to apply"
status: done
revision: 6
createdAt: 2026-12-10T16:52:52.979Z
updatedAt: 2026-12-10T17:19:28.995Z
boardId: task-mxhsphrh-46rxom
chore: true
choreReason: "The panel does not write criteria for the owner (its edit lands nowhere), the chat command is panel-only, and the only working human door is the TTY script; it must accept a full owner patch, not just a basis."
nonScope: ["No other script, no plugin edit, no panel code", "Do not touch the live record: that is the owner's run", "Do not change the basis mode's output shape"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["scripts/owner-basis.mjs 201 lines: {initiative, patch} mode added; TTY check and phrase unchanged; basis mode output unchanged", "copy rev 14 → patch → rev 15 status ready, R-SEAT criteria AC-1,AC-2,AC-3 in order, EXIT 0", "refusals on the copy: human_tty_required, confirmation_phrase_mismatch, stale (--rev 12 at rev 15), unknown_field (titel); copy sha256 unchanged after each", "basis mode on the copy: 15/15 owner bases minted, EXIT 0", "reports/owner-R-SEAT.json regenerated with the record's own field names and validated against a disposable copy"]
resultSummary: "The owner's write door now accepts any owner patch as well as a basis, with the same TTY check and phrase. On a disposable copy the R-SEAT patch wrote capability + AC-1..AC-3 in order and returned the record to ready (rev 15); a wrong phrase, a stale revision and an unknown field each wrote nothing, and the basis mode still mints 15/15."
role: BACKEND
scope: [scripts/owner-basis.mjs]
---

Extend the owner's write door so it can carry any owner patch, not only a basis: keep the TTY check and the exact confirmation phrase, accept a file with {initiative, patch} and pass the patch through the analysis service with human origin, and keep the existing basis file working. Then regenerate the prepared R-SEAT patch file from the record's own field spelling and prove the whole path on a disposable copy: the record becomes ready and R-SEAT carries AC-1..AC-3.
