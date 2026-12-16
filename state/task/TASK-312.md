---
id: TASK-312
kind: task
title: "Verify + repack: document intake keeps the record ready (unblock delegations)"
status: cancelled
revision: 6
createdAt: 2026-12-15T13:25:39.296Z
updatedAt: 2026-12-15T14:17:17.743Z
acceptance:
  - text: "`node --test plugins/analysis/test/*.test.mjs` passes and the count is quoted; document-intake tests pass"
    done: false
  - text: "`node scripts/pack-plugin.mjs --dir plugins/analysis` exit code and new version quoted (analysis 0.1.82 → next); `node scripts/check-portability.mjs` 25/25 exit 0; `node scripts/check-file-size.mjs` exit 0"
    done: false
  - text: "a short probe (one-off command, not a new file) shows the fixed path: a ready record written by analysis_document_intake commit stays ready and has no pending impact; a draft record with no pending impacts becomes ready after a commit; report SHORT ≤12 lines with commands, output, exit codes"
    done: false
boardId: task-mxoqi38c-5r6u7f
chore: true
choreReason: "Verify an inline bug fix (document intake keeps/re-readies the record) and repack analysis so delegations are unblocked."
nonScope: ["no source edits", "no record edits", "no restart :3080, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: ["measurement: verify analysis document-intake keep-ready fix, repack analysis plugin"]
---

Verify the inline fix in the document-intake commit path and repack analysis: run the analysis suite, repack the analysis plugin, run check-portability and check-file-size, and run a one-off probe showing a ready record stays ready after a document commit and a draft record with cleared impacts becomes ready. Quote commands, output and exit codes. Read-only otherwise. Short report.
