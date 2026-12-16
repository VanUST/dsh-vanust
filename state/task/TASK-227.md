---
id: TASK-227
kind: task
title: "UX-2: one selection per moment (counts, list, plan, cases, last run)"
status: cancelled
revision: 5
createdAt: 2026-12-14T13:45:49.157Z
updatedAt: 2026-12-14T14:30:49.758Z
acceptance:
  - text: "one selection per moment: the header counts, the requirement list, the plan and the case list come from the same read (analysis record + plan projection + case library) and the same rules — drafts and archived are counted separately, 'no accepted requirements' is shown when none exist (never '0 %' with no data), and active requirements without capability or case still appear"
    done: false
  - text: "the case counter reads the case library (state/cases via the cases service), not old test records: checked = verified among active cases, with superseded in history; clicking the number shows the same rows"
    done: false
  - text: "the case card takes the last measured run from the full record's `runs` (not `lastRun`), and the card separates the last run, the last successful verification and the measured negative control; missing or diverged sources show the reason and an «Обновить»/reload action, never a zero"
    done: false
  - text: "the panel client and the test-cases client are rebuilt from source (build-client / their own build), the panel suite and the test-cases suite pass (66+ and 99), check-portability exits 0 after repacking what changed, check-file-size exits 0; quote commands with exit codes; report SHORT: ≤20 lines"
    done: false
boardId: task-mxnbs68z-0avcgk
nonScope: ["UX stages 3-5 (layout/theme/keyboard/a11y, plan edits, load) — later slots", "no projection format change; no new screen this slot", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 0d30ef7c-7284-4224-be03-2476884e125f
preset: backend
reqIds: [R-UX]
role: BACKEND
scope: [plugins/project-state-panel/src/, plugins/project-state-panel/package.json, plugins/test-cases/client/, plugins/test-cases/package.json]
sessions:
  - sessionId: 0d30ef7c-7284-4224-be03-2476884e125f
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T13:45:42.818Z
---

UX-2 (UX-PLAN.md stage 2, R-UX): make the panel show ONE selection per moment. The header counts, requirement list, plan screen and case list must derive from the same read and the same rules of UX-PLAN.md «Что считать»: proven among active plan requirements, not proven split by unverified/violated/deferred with reason and date, drafts and archive separately, active requirements without capability/case still listed; no «0 %» when there is no accepted requirement. The case counter must read the case library, not old test records. The case card must take the last measured run from the full record's `runs` (not `lastRun`) and keep last run, last successful verification and measured negative control distinct. Where sources diverge or are incomplete, show the reason and an «Обновить»/reload action, never a zero. Rebuild the panel client (and test-cases client if its source changes), run the panel and test-cases suites, repack and prove check-portability and check-file-size exit 0. Short report.
