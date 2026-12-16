---
id: TASK-174
kind: task
title: "Review the extraction wave: duplicates, organisation and scalability, style, contract"
status: cancelled
revision: 6
createdAt: 2026-12-14T11:11:08.309Z
updatedAt: 2026-12-14T15:00:06.615Z
acceptance:
  - text: "findings grouped by the four areas the owner asked for: duplicates, organisation and scalability, uniform style and contract"
    done: false
  - text: "every finding names file:line, the concrete defect and the smallest fix; nothing restated as 'looks fine' without naming what was checked"
    done: false
  - text: "the economy verdict names what should not exist (a wrapper, a duplicate helper, a module that only forwards), if anything"
    done: false
  - text: "the contract verdict checks: public exports of the entry files preserved, tool schemas and refusal texts unchanged, the write order and single lock survive; each with evidence"
    done: false
boardId: task-mxn6958k-wywna2
chore: true
choreReason: "Owner-requested single review of the extraction wave (duplicates, organisation and scalability, uniform style and contract); review work implements no requirement and changes nothing."
nonScope: ["no edits, no code", "no re-measurement of the gates (the tester runs them separately)"]
owner:
  kind: agent
  label: REVIEWER
preset: reviewer
reqIds: [R-NAV2]
role: REVIEWER
scope: ["the extraction wave review: read-only, duplicates, organisation, style, contract"]
---

One review of the extraction wave, as the owner asked: judge the diff against base 0d7efad and the new modules under plugins/*/lib on four axes. (1) Duplicates — the same helper, rule or constant present in more than one module, or a copy left beside the new owner. (2) Organisation and scalability — a module that only forwards, a circular import back into an entry, a misplaced owner, a giant module, a file that does not belong in lib. (3) Uniform style — naming, export style, comment style, error handling style across the new modules. (4) Contract — public exports of the entry files preserved (compare with HEAD), tool schemas and refusal texts unchanged, the write order and single lock survive. Report findings with file:line and severity, then a one-line verdict per area. Read-only.
