---
id: TASK-034
kind: task
title: "E-W4a: a class may be raised, never lowered"
status: done
revision: 6
createdAt: 2026-12-11T08:53:14.954Z
updatedAt: 2026-12-11T08:54:39.045Z
boardId: task-mxir0j3v-ycy8mx
chore: true
choreReason: "OWNER-ADDENDUM E-W4/E-D4: delegate_task refuses any declared class that differs from the computed one, so declaring a heavier class (which only adds gates) is rejected and the agent guesses in a loop."
nonScope: ["No change to computeChangeClass's result", "No classPreview tool in this row (a later row)", "No taskboard change"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["delegate probe: L0 over an L1 diff → refused change_class_mismatch with computedClass L1 and acceptedChangeClass L1; L1 over L1 → starts; L2 over L1 → starts; L1 over L2 → refused with computedClass L2; L2 and L1 over an L0 diff → start", "node --test tests/b7/change-class.test.mjs → 3 pass, 0 fail, EXIT 0 (the test now asserts the weight comparison and acceptedChangeClass)", "node --test plugins/orchestrator/test/*.test.mjs → 112 tests, 109 pass, 3 known reds (R-SEAT in the live record; two destructive-guard rows on untouched files)"]
resultSummary: "The delegation gate now applies the close's arithmetic: a declared class heavier than the computed diff starts (it only adds gates), a lighter one is refused with the diff's class named as the accepted declaration (acceptedChangeClass), and the computed class stays the single source of truth."
role: BACKEND
scope: [plugins/orchestrator/orchestrator.mjs]
---

Make the delegation gate use the same arithmetic as the close: a declared class heavier than the computed one starts (it only adds gates), a lighter one is refused with the computed class named as the accepted declaration; the computed class itself never changes. Prove both directions and keep the orchestration suite green.
