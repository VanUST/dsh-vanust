---
id: TASK-046
kind: task
title: "W2-T3: a gate that catches a stale bundle"
status: done
revision: 6
createdAt: 2026-12-11T09:11:52.179Z
updatedAt: 2026-12-11T09:34:44.306Z
boardId: task-mxiroh1w-e3n082
chore: true
choreReason: "PLAN.md W2-T3: the committed designmap bundle can drift from its source with no gate saying so, so a stale artifact passes every check."
nonScope: ["No change to the designmap source or the committed bundle", "No other check file, no profile change", "No docs"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["red: one corrupted byte in the scratch bundle → [FAIL] designmap:bundle-fresh, \"dist/index.mjs: the committed bytes differ from a fresh build, so the bundle is stale\", exit 1", "green: the scratch copy restored → [PASS] designmap:bundle-fresh, 22/23 checks pass", "committed bundle unchanged by both probes: sha256 e12be732… (dist/index.mjs) and 9d612503… (client.js) before and after", "the overall exit stays 1 because tarball:matches-source is red on project-state and taskboard sources changed without a repack — a separate row"]
resultSummary: "check-portability now rebuilds the designmap bundle in a temporary copy and compares it byte-for-byte with the committed dist/index.mjs and client.js, naming the differing file; a corrupted scratch byte is red and the restored bytes are green, while the committed bundle is only read."
role: BACKEND
scope: [scripts/check-portability.mjs]
---

Close the stale-bundle hole: check-portability rebuilds the designmap bundle into a temporary directory and compares it with the committed dist/index.mjs and client.js, naming the differing file and failing; prove the check with a corrupted scratch byte (red) and the restored bytes (green).
