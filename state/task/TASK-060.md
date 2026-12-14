---
id: TASK-060
kind: task
title: "W2-T2+T4: declared dependency and one shipping rule"
status: done
revision: 6
createdAt: 2026-12-11T09:45:21.345Z
updatedAt: 2026-12-11T09:51:52.394Z
boardId: task-mxisvjho-nvwgq0
chore: true
choreReason: "PLAN.md W2-T2 and W2-T4: the orchestrator uses delegation-brief without declaring it, and the plugins' files lists are neither checked against what ships nor derived from a stated rule."
nonScope: ["No plugin behaviour change", "No profile, no docs, no test deletion"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node scripts/check-portability.mjs → [PASS] plugins:files-match-shipping-rule, 24/24 checks, exit 0", "negative control on a /tmp copy: a missing file, an uncovered import and a glob are each reported by name", "absence probe: both import specifiers give MODULE_NOT_FOUND and the throw names the file and both package names", "orchestrator 0.1.123 → 0.1.124 with peerDependencies on @cc/dsh-delegation-brief; skills 0.1.18 → 0.1.19 with 20 explicit skill paths instead of the glob"]
resultSummary: "The orchestrator declares its delegation-brief peer dependency with the absence behaviour unchanged, and one shipping rule module now decides what a plugin ships: the check reads it, every files list matches the disk, and the one real finding (a skills glob) is an explicit list."
role: BACKEND
scope: [plugins/cc-dsh-orchestrator-0.1.123.tgz]
---

Close the two packaging rows: declare the orchestrator's delegation-brief dependency with its absence behaviour unchanged, state one shipping rule for plugin archives, and make every files list and the check agree with that rule and with the disk.
