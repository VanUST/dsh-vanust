---
id: TASK-271
kind: task
title: "R-UXPANEL: rework the state panel — clear execution picture and editing of requirements, plan, cases, tasks"
status: cancelled
revision: 6
createdAt: 2026-12-15T09:48:01.587Z
updatedAt: 2026-12-15T11:17:23.761Z
acceptance:
  - text: "owner can manage from the panel, through the owning services (no new store): edit a requirement's owner fields (text, criteria, capability), its status transitions where the service admits an owner write, edit a case (case_update), change task status/row (taskboard service) and confirm a draft — each change reaches the service and survives a re-read; where a needed verb has no panel endpoint, the endpoint is added on the service the panel already calls (human origin preserved — the panel is the"
    done: false
  - text: "the panel says at a glance what is done, what is checked and what remains: every requirement and plan row carries an explicit state (proven / checked with its last run / in work / remaining / draft not confirmed), with the reason when not proven, and the plan screen shows the execution picture without reading a matrix"
    done: false
  - text: "visual redesign of the whole panel for clarity (hierarchy, density, labels, states, contrast, theme, narrow screen): screenshots before/after at 1440×900 and 390×844 in both themes, keyboard order and focus preserved, axe no serious/critical violations; no dead controls, no zero where data is missing"
    done: false
  - text: "evidence: rebuilt client + packed plugin, panel tests (existing 66/66 plus new ones for the edit actions and the state wording), check-file-size exit 0, check-portability exit 0; report SHORT: ≤25 lines with what was verified in the browser and what was not"
    done: false
boardId: task-mxoiq93e-91bsa6
nonScope: ["no change to the services' contracts beyond adding a missing owner verb on the owning plugin", "no new data store, no agent-origin write from the panel", "no restart :3080, no commit"]
owner:
  kind: agent
  label: UX/UI
preset: ux
reqIds: [R-UXPANEL]
role: UX/UI
scope: [plugins/project-state-panel/]
---

Owner wants the state panel reworked end to end (R-UXPANEL, quote in the record): (1) visual clarity — redesign the whole panel so the owner sees at a glance what is done, what is checked and what remains, per requirement and per plan row, with the reason when not proven; (2) management — add the missing edit paths so the owner edits requirements (text, criteria, capability, status), plan rows, test cases and tasks from the panel, and confirms drafts, each change going through the owning service (panel submits as the owner, human origin; no new store); (3) verify in the browser at 1440×900 and 390×844 in both themes with screenshots before/after, keyboard order and axe; rebuild the client, pack the plugin, keep the panel tests green and the file-size/portability gates ok. Report what was verified and what stayed manual.
