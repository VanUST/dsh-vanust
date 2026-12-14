---
id: TASK-030
kind: task
title: "E-W1c: grouped unknown patch keys and the exported mask"
status: done
revision: 6
createdAt: 2026-12-11T08:47:13.654Z
updatedAt: 2026-12-11T08:52:20.187Z
boardId: task-mxiqspih-qwkk0g
chore: true
choreReason: "Two defects from the E-W1b row: mergePatch aborts on the first unknown patch key, and the agent-writable mask is duplicated in analysis.mjs; the mask must be exported from its owner so the copy dies."
nonScope: ["No analysis.mjs edit in this row", "No change to the write path's accepted keys", "No docs"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["fresh node process: ten unknown top-level patch keys → one answer, unknown_field, findings 10 with paths bad1…bad10, message naming all ten; bytes unchanged, rev 1", "one unknown key still answers with one finding, same text as before", "exports present: AGENT_REQUIREMENT_KEYS [id,status], OWNER_REQUIREMENT_FIELDS 12, SEMANTIC_FIELDS 16, PATCHABLE 17, TOP_LEVEL_KEYS 27", "node --test plugins/analysis/test/*.test.mjs → 71 pass, 0 fail, EXIT 0", "live record reads unchanged: rev 23, ready"]
resultSummary: "mergePatch now reports every unknown top-level patch key in one answer with one named finding per key, and the mask constants are exported from store.mjs so a second file can import the rule instead of restating it."
role: BACKEND
scope: [plugins/analysis/store.mjs]
---

In store.mjs: collect every unknown top-level patch key and return them all as named findings instead of throwing on the first; export the constants the agent-writable mask is built from, so analysis.mjs can import the rule instead of restating it. Prove with ten unknown keys in one response and with the plugin suite green.
