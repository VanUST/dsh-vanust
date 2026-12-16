---
id: TASK-403
kind: task
title: "Fix astra review doc findings: draft count + case form claim, UX plan dead links"
status: cancelled
revision: 6
createdAt: 2026-12-16T10:46:56.108Z
updatedAt: 2026-12-16T11:03:54.704Z
acceptance:
  - text: "PLAN.md:29: replace the false 'the 44 unproven requirement drafts carry the owner basis' wording with the truth from docs/analysis/harness-workflow.json: requirements carry the owner basis; two requirements remain drafts (verify the actual count from the record: count draft:true) — state the exact number you measured and quote the command; do not change the counts 46/19/27/17/0/4 unless the record says otherwise (read it)"
    done: false
  - text: "PLAN.md:118 (4b Cases row): the text 'No panel CRUD yet. Proposal: ...' is false — the panel has the case form (plugins/project-state-panel/src/requirements/case-form.mjs:37-51) for creating/editing cases from the library fields; rewrite the row to say what exists now (case create/edit form in the panel through the case library with revision) and keep only the remaining honest gap if any"
    done: false
  - text: "UX-PLAN.md broken anchors to vanished lines: line 19 links PLAN.md#L204-L215, PLAN.md#L457-L473, PLAN.md#L91; line 102 links PLAN.md#L372-L374; line 109 links PLAN.md#L612-L613 — PLAN.md is now 159 lines so these anchors point to nonexistent lines. Replace each dead link with a working link to the current relevant PLAN.md section (e.g. design/answers/remaining work) or plain text naming the section; check every remaining markdown link to the plan/docs/plugins in UX-PLAN.md resolves to an existin"
    done: false
  - text: "verify: `node scripts/check-documentation.mjs` exit 0; `node scripts/check-file-size.mjs` exit 0; a link/anchor check over the two root plan files reporting 0 dead anchors against existing files/lines; only those two files edited; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT ≤12 lines with changed lines and evidence"
    done: false
boardId: task-mxq09qlq-nx14lm
chore: true
choreReason: "Astra review WRONG findings: the root programme plan states 44 drafts (actually 2) and denies the case form that exists; the root UX plan links point to vanished line anchors (the plan is now 159 lines). Docs text fixes only, no contract or code; debt gate blocks L1/L2 so this runs as L0."
nonScope: ["no edits outside the two root plan documents", "no registration of the files in docs/INDEX", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-DOCTRUTH]
role: BACKEND
scope: ["the two root plan documents text corrections"]
---

Fix the two documentation divergences from the astra review: root programme plan draft count (2, not 44) and the false 'No panel CRUD yet' case-form row; root UX plan dead links to vanished line anchors. Only the two root plan files; checks quoted. Short report.
