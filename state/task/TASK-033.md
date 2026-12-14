---
id: TASK-033
kind: task
title: "E-W1f: import the write mask instead of copying it"
status: done
revision: 6
createdAt: 2026-12-11T08:52:11.187Z
updatedAt: 2026-12-11T08:53:18.786Z
boardId: task-mxiqz364-qudtv1
chore: true
choreReason: "analysis.mjs still declares its own AGENT_WRITABLE copy of the write mask; store.mjs now exports the rule, so the copy must die before the two drift apart."
nonScope: ["No store.mjs edit", "No change to the schema's other fields", "No docs, no repack"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["fresh node process importing both modules: agentWritable {\"record\":[\"trace\",\"human\"],\"requirement\":[\"id\",\"status\"],\"inputs\":[\"proofRuns\",\"human\"]}, equal to the previous literal output (equals previous output true); record writable = PATCHABLE − SEMANTIC_FIELDS + human", "schema unchanged: 26 record keys, 7 requirement keys, ownerOnly 16 + 5, sampleMatchesValidator true", "node --test plugins/analysis/test/*.test.mjs → 71 pass, 0 fail, EXIT 0", "live call of analysis_schema from this session returned the same shape (schemaVersion 1, sampleMatchesValidator true)"]
resultSummary: "The write mask now has one owner: analysis.mjs imports PATCHABLE, SEMANTIC_FIELDS and AGENT_REQUIREMENT_KEYS from store.mjs and builds schema.agentWritable from them, with byte-identical output; the plugin suite stays green."
role: BACKEND
scope: [plugins/analysis/analysis.mjs]
---

Kill the duplicated mask: make analysis.mjs import the agent-writable rule from store.mjs and build schema.agentWritable from the import, with the same output as before; prove with a fresh process and the plugin suite.
