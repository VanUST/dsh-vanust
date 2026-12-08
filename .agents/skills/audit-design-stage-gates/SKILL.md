---
name: "audit-design-stage-gates"
description: "Build a strict design-document gate map: per-stage verdicts from real artifacts, order violations marked provisional, and an allowed/forbidden next-action list."
whenToUse: "When asked to audit a multi-stage project against its design document and decide which stages are actually closed, without implementing or re-running experiments."
metadata:
  evolvedFrom: "task-mw9cb5pl-3ncro7 DESIGN-COMPLIANCE (reports/compliance/GATE_MAP.md)"
  evolvedAt: "2026-11-09T14:15:10.742Z"
---

# Audit design-stage gates

Use when the deliverable is a compliance matrix over a design document and existing artifacts. Do not run new experiments; do not edit others' code or reports.

## Steps

1. Extract stage boundaries from the design doc with line numbers: `grep -n '^### Этап\|^### Stage' spec.md`. Read each stage's Gate block verbatim. The order rule ("do not advance if the previous critical gate is unmet") is usually one explicit line — cite it.
2. Inventory artifacts with timestamps and sizes: `find reports -type f -printf '%s %TY-%Tm-%Td %TH:%TM %p\n' | sort`. Timestamps reveal concurrent/in-progress work; treat a directory with only run.log as INCONCLUSIVE, not as a result.
3. For each stage assign one verdict: PASS (gate met), PARTIAL (some clauses met, mandatory clause missing), FAIL (artifact exists and contradicts the criterion, e.g. a negative primary result), BLOCKED (prerequisite prevents the work), INCONCLUSIVE (artifact missing/in progress). Never upgrade PARTIAL to PASS because the author claims it.
4. Separate a stage's own gate from its prerequisites. A metamorphic or analytic gate can PASS on synthetic fixtures while the stage still cannot be accepted because an earlier gate is open — mark it "PASS, provisional" and say why.
5. Check the data layer yourself: `du -sb data/raw/*`, file counts, extracted frame counts, and the manifest fields the gate depends on (`intrinsics`, `split_plan` granularity, `leakage_report` verdict). A 643 KB "real geometry" directory is not a dataset; a plan with only environment names has no dev/cal/final frames.
6. Read the audit report's own verdict: a "GT quality report attached" gate can fail because the report says FAIL. Quote the failing sub-check counts and what was not audited.
7. Mark every artifact produced before its prerequisite gate as **provisional** in a dedicated table: artifact -> formal stage -> missing prerequisite -> status. Keep legitimately in-order artifacts (oracle/analytic) out of the provisional list.
8. Produce a next-action list split in two: allowed now (work that closes the first open gate) and forbidden until the gate closes (later stages, and any claim the artifacts cannot support). Name the exact missing evidence for each forbidden transition.
9. State blockers with the command/output that proves them, and repeat author-disclosed limitations rather than softening them.

## Traps

- A downstream utility experiment (PnP/retrieval on a localizer) is not acceptance of an upstream renderer; check which gate each artifact actually belongs to.
- "Held-out" can mean held-out synthetic cameras. That does not satisfy "held-out real views".
- A negative result is a FAIL of the usefulness gate, not a neutral outcome; the design doc usually prescribes what to fix before the next stage.
- A metric-calibration suite (PSNR/depth/normal sensitivity) is instrumentation, not the stage's utility gate.
- Concurrent agents may write artifacts during the audit; timestamp the snapshot and exclude in-progress dirs from verdicts.
