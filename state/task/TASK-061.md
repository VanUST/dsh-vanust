---
id: TASK-061
kind: task
title: "W2-T6: measure the case library's weight"
status: done
revision: 5
createdAt: 2026-12-11T09:45:31.191Z
updatedAt: 2026-12-11T09:50:13.934Z
boardId: task-mxisvnz1-ebgv8a
chore: true
choreReason: "PLAN.md W2-T6: the case library mixes durable records with derived run output, and nobody has measured which part is weight that can be pruned without losing evidence."
nonScope: ["No deletion, no edit, no case retirement", "No product code"]
owner:
  kind: agent
  label: GATHERER
  sessionId: 1487d666-dd3a-48f1-9dcc-9f7769a10c57
preset: gatherer
resultEvidence: ["measured tree: 98 files / 168,124 B — 6 case records 82,561 B (49.1%), 1 journal 10,443 B (6.2%), 91 run files 75,120 B (44.7%)", "runs/ is gitignored (.gitignore:59) and reproducible from the stored command and test hash (test-cases.mjs:1305-1317, runner.mjs:203-264)", "prune criterion: keep the lastVerified and redFirst directories per case → 12 historical runs / 31,339 B removable, 11 load-bearing runs / 43,781 B kept", "HEAD holds 233 files / 3,936,042 B against 6 records in the tree: 232 tracked files (3,641,125 B) are deleted in the worktree with no commit that records it"]
resultSummary: "The case library was measured: 98 files / 168 KB in the tree, of which runs are 44.7% and reproducible, and 12 historical runs (31 KB) can be pruned while keeping the load-bearing 11; the report also flags that 232 tracked files are deleted in the worktree with nothing recording the retirement."
role: GATHERER
scope: [docs/cases/README.md]
sessions:
  - sessionId: 1487d666-dd3a-48f1-9dcc-9f7769a10c57
    label: GATHERER
    role: GATHERER
    status: sleeping
    createdAt: 2026-12-11T09:45:27.127Z
---

Measure the case library's weight: how much is durable record and how much is derived run output, which part can be pruned with a stated criterion, and what each prune would cost in evidence.
