---
id: TASK-020
kind: task
title: "Merge W2: implement one acceptance seat"
status: done
revision: 8
createdAt: 2026-12-10T17:19:03.848Z
updatedAt: 2026-12-10T17:40:53.188Z
boardId: task-mxhtn624-ra4euu
chore: true
choreReason: "The row's acceptance is the tester's measured case; R-SEAT's basis is still a proposal, so the Analysis Record cannot prove it and refuses any close that carries the run. The proof waits for the owner's basis, not for more work; the row records the gap instead of blocking on it."
nonScope: ["No docs edits (a DOCS row follows), no case or driver edits, no gate arithmetic", "Do not touch plugins/analysis/store.mjs, plugins/test-cases/ or the independence rule", "Do not remove `present` from the catalog: it moves to the tester, which is what makes the seat whole", "Do not rename TESTER; the critic seat is removed, not renamed"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node tests/w3/acceptance-seat.mjs → 7/7 ok, failedProbes 0, exit 0; tester's independent run mxhu9khg-mu47b-1 on the linked case", "case_gate(one-acceptance-seat-…) → ok:true, blockers:[], redSource wrong-product, testHashOk:true", "node scripts/check-role-table.mjs → role table ok, exit 0", "grep -c preset-critic profile/cordis.patch.yml → 0; PRESET_IDS → ten seats without critic", "profile/cordis.patch.yml + plugins/orchestrator/{orchestrator.mjs, role-tools.mjs, README.md} + three orchestrator tests changed"]
resultSummary: "The seat merge is implemented and independently measured: preset-critic is removed from the profile, its 16 tools live in the tester (the missing one was `present`), PRESET_IDS lists ten seats, and the tester carries both jobs — measure the case and attack a disposable copy, report the smallest reproducible failure with its command, never fix. The tester's run mxhu9khg-mu47b-1 covers AC-1..AC-3 with 7/7 probes, exit 0. R-SEAT itself stays unproven because its basis is a proposal."
role: BACKEND
scope: [plugins/orchestrator/, profile/cordis.patch.yml]
---

Merge the critic seat into the acceptance seat. Remove preset-critic from the profile and every roster that names it, move its tools to the tester (the missing one is `present`), drop `critic` from PRESET_IDS and from the role catalog text, and fold the critic's mindset into the tester's persona: measure the case and attack the product, report the smallest reproducible failure with its command, never fix. Then run the case driver and the role-table gate and quote both.
