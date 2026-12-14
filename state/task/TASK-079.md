---
id: TASK-079
kind: task
title: "Case library: the six defects from the owner's review"
status: done
revision: 5
createdAt: 2026-12-11T11:05:57.312Z
updatedAt: 2026-12-11T11:26:37.359Z
boardId: task-mxivr1vx-rmtfju
chore: true
choreReason: "The owner's review of the case library lists six defects that cost a tester an hour of reruns: a stale reverse link, a red lost on a re-pin, a human layer demanded for an unchanged call, a surface that rejects a compose file, a deprecated case still counted, and a link change that does not say what it needs."
nonScope: ["No change to the run contract, the summary contract or the gate verdicts", "No other plugin; F8 is another project's Makefile, not this kit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 21288cc2-a28b-4142-b4a5-71237b5b4c59
preset: backend
resultEvidence: ["one probe per defect, red on a saved copy of the code before the change and green on the product: F1 gateAfterRelink linked [] blockers [] → linked [the case] blockers [NOT_MEASURED]; F3 unchangedCall human_required → ok revision 1 while a changed call still demands the human layer; F4 docker-compose.dev.yml surface_internal → recorded, hashed and stale on drift; F5 repinSameBytes redKept false → redKept true, changed bytes still invalidate; F6 gateAfterDeprecate blocker NOT_MEASURED → no blocke", "F2 confirmed by probe without a change: relink → stale, next green required, red kept", "node --test plugins/test-cases/test/*.test.mjs → 99 tests, 98 pass, 1 fail — the same pre-existing failure from missing state rows; node --test tests/w3/surface.test.mjs plugins/taskboard/test/*.test.mjs → 134 pass, exit 0"]
resultSummary: "Five of the six review defects are fixed and proven one probe each: the gate's reverse link follows a relink, an unchanged update no longer demands the human layer, a compose file is a real surface, a re-pin to the same test bytes keeps the recorded red, and a deprecated case leaves the blocker list; the sixth already held and was proven rather than changed."
role: BACKEND
scope: [plugins/test-cases/test-cases.mjs]
sessions:
  - sessionId: 21288cc2-a28b-4142-b4a5-71237b5b4c59
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-11T11:05:52.051Z
---

Fix the six defects the owner's review found in the case library, one probe each: the reverse link follows a relink, an unchanged update needs no human layer, a compose file counts as a surface, a re-pin keeps the recorded red when the test bytes are unchanged, a deprecated case leaves the blocker list, and a link change keeps its documented consequence.
