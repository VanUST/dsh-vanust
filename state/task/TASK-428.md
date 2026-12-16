---
id: TASK-428
kind: task
title: "Fix: publish completionContext on ccProjectState service (registry_invalid root cause)"
status: cancelled
revision: 5
createdAt: 2026-12-16T11:53:44.784Z
updatedAt: 2026-12-16T11:55:37.576Z
acceptance:
  - text: "Root cause found: plugins/project-state/index.mjs publishes the ccProjectState service wrapper (lines 142-168) without completionContext, while core.mjs line 294 attaches service.completionContext = completionContext. The analysis plugin asks ctx.get('ccProjectState')?.completionContext?.(cwd, now) (analysis-apply-wiring.mjs:19) and silently falls back to 'project-state core is not mounted'. Fix: expose completionContext on the published wrapper — e.g. completionContext: (cwd, now) => open(typeof cwd === 'string' && cwd !== '' ? cwd : process.cwd()).completionContext(cwd, now) (match how open stores per-cwd core; pass cwd and now through). Also make analysis-completion-context.mjs report the real reason when the service or its completionContext is missing (name what is absent) instead of the misleading generic text — keep fail-closed behaviour"
    done: false
  - text: "tests: in plugins/project-state/test add a test that the plugin's published service (apply with a fake ctx/provide capture) exposes completionContext and returns {registry:{current}, plan:{fingerprint}} for a temp project; in plugins/analysis/test add a test that completionContextFor(config) with a working service yields the service context and a missing one still fails closed with a clear message; run both plugin suites (`node --test plugins/project-state/test/*.test.mjs`, `node --test plugins/analysis/test/*.test.mjs`) and quote counts/exit codes; check-chain 60 modules; check-file-size (--write-baseline only if needed, report)"
    done: false
  - text: "bump plugins/project-state/package.json to 0.1.76 and repack with `node scripts/pack-plugin.mjs --dir plugins/project-state` (and analysis if its file changed), run `node scripts/check-portability.mjs`; do NOT apply/restart servers yourself (DEVOPS does it); do NOT touch other plugins beyond project-state/index.mjs+test+package.json and analysis-completion-context.mjs+test/package if changed; no commit; report SHORT ≤15 lines: fix diff summary, test counts/exit codes, versions packed"
    done: false
boardId: task-mxq2nof9-mx9jf0
chore: true
choreReason: "Plan completion blocked: analysis check reports registry_invalid 'project-state core is not mounted' although completionContext works when called directly. Root cause: the published ccProjectState wrapper in project-state/index.mjs lacks completionContext (core.mjs has it). Fix wiring, test, repack."
nonScope: ["no other plugins, no docs, no server restarts, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 5be9b2c8-b66d-465b-a8f4-3a708ce240c2
preset: backend
reqIds: [R-CLOSE]
role: BACKEND
scope: [plugins/project-state/, plugins/analysis/lib/analysis-completion-context.mjs]
sessions:
  - sessionId: 5be9b2c8-b66d-465b-a8f4-3a708ce240c2
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-16T11:03:39.507Z
---

Fix the published ccProjectState service missing completionContext (root cause of registry_invalid in analysis completion), improve the fail-closed message, add tests, bump project-state to 0.1.76 and repack; do not apply/restart. Short report.
