---
id: TASK-010
kind: task
title: "W1-T4 owner confirmation script for the basis re-base"
status: done
revision: 7
createdAt: 2026-12-10T15:25:45.152Z
updatedAt: 2026-12-10T15:29:32.728Z
boardId: task-mxhplgju-gtmjr4
chore: true
choreReason: "W1-T4 needs a human door the owner can actually operate: the panel command could not be typed in chat, and the agent may not mint an owner basis (W1-T2). This one script is that door and nothing else."
nonScope: ["No product plugin change: if the service cannot mint this way, report design_problem with file:line instead of widening", "No change to the record's requirements beyond the basis", "Do not run the mint against the live record: verify on a disposable copy; the owner runs the real one"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["new file scripts/owner-basis.mjs (189 lines, node built-ins only)", "no TTY: `node scripts/owner-basis.mjs reports/w1-basis.json < /dev/null` → {ok:false, code:'human_tty_required'}, exit 2, record sha256 unchanged", "TTY + exact phrase (disposable copy at rev 8): 15 requirements minted, each read back kind=owner quoteHash=verified, record rev 9, status ready, only requirements[].source (+rev/updatedAt/updatedBy/fingerprint/history) changed, exit 0", "wrong phrase → confirmation_phrase_mismatch, exit 2, record untouched (rev 8, proposal)", "stale rev → stale, exit 2, record untouched", "live record untouched: sha256 of docs/analysis/harness-workflow.json equals the copy taken before the task"]
resultSummary: "The owner's confirmation door exists and is proven on a disposable copy: without a TTY it refuses human_tty_required and writes nothing; with a TTY and the exact phrase CONFIRM harness-workflow <rev> it mints all 15 owner bases through the service (each read back kind=owner, quoteHash verified) and moves the copy to rev 9; a wrong phrase and a stale revision write nothing and name the reason. The live record was not touched."
role: BACKEND
scope: [scripts/owner-basis.mjs]
steps: ["Read how plugins/analysis/store.mjs mints an owner basis (mintOwnerBasis, authorityOf) and how createService is loaded", "Write scripts/owner-basis.mjs: --initiative, --file, --rev, --dry-run; print each id and quote", "Refuse without process.stdin.isTTY with code human_tty_required and write nothing", "Ask for the exact phrase CONFIRM <initiative> <rev>; a mismatch refuses naming the reason", "Write through service.upsert with by:'human' and the source {kind:'owner', quote} per requirement; print the new revision and each basis kind", "Verify on a disposable copy: the TTY refusal, the wrong phrase, and the successful mint with a recomputed hash; quote the commands and their output"]
stepsDone: 0
---

Write scripts/owner-basis.mjs: the owner's one-line door that mints the W1-T4 basis. It reads a {initiative, requirements:[{id,quote}]} file, prints every id with its quote, refuses unless stdin is a TTY, asks the operator to type the exact phrase CONFIRM <initiative> <rev>, and only then calls the analysis service's upsert with by:'human' and source {kind:'owner', quote} per requirement, printing the new revision and each basis kind. A wrong phrase or a stale revision writes nothing and names the reason. Verify on a disposable copy, never on the live record.
