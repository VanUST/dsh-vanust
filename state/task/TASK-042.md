---
id: TASK-042
kind: task
title: "E-W2b: the delta tool and a revision in every answer"
status: done
revision: 6
createdAt: 2026-12-11T09:04:35.189Z
updatedAt: 2026-12-11T09:07:39.883Z
boardId: task-mxirf41f-2avgrz
chore: true
choreReason: "OWNER-ADDENDUM E-W2: the delta exists in the store but no tool reaches it, so an agent still resends whole rows and every mutation response still hides the revision the next call needs."
nonScope: ["No store.mjs edit", "No profile row (a following DEVOPS row)", "No docs"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["copy of the live record, fresh process: analysis_delta ok, rev 24, applied status; stale delta refused with currentRev 24 and the file unchanged; owner field refused naming requirements[0].text", "every mutation answer carries a revision: upsert refusal human_required rev 24, impact ok rev 25, stale impact currentRev 25, intake rev 26, upsert success rev 27, stale upsert currentRev 27; clarity_signal reports rev null (it writes the clarity journal, not the record)", "node --test plugins/analysis/test/*.test.mjs → 71 pass, 0 fail, EXIT 0"]
resultSummary: "analysis_delta applies one requirement-field delta through the store path (73 bytes instead of 776) and answers with the new revision; a stale revision refuses with the current one and writes nothing; every analysis mutation answer now carries the revision the next call needs."
role: BACKEND
scope: [plugins/analysis/analysis.mjs]
---

Expose the delta: a tool that applies one requirement-row change through the store's delta path and answers with the new revision, and make every analysis mutation answer carry the current revision so the next call always has its expectedRev. Prove the delta path, the stale refusal and the rev in each answer, with the suite green.
