---
name: "diagnose-head-side-vs-solver-side-by-px-at-gt"
description: "A pose gate fails mostly inside RANSAC: project each row's predicted cloud at its ground-truth pose, compare with the oracle floor and the solver's inlier threshold, and name head-side vs solver-side before touching either."
whenToUse: "Use when a learned scene-coordinate or pose gate reports 0/N held-out with most rows ending in \"RANSAC failed to find a valid model\", or whenever someone proposes a solver fix, focal re-estimation or \"more data\" off a RANSAC-failure count alone. Also use before opening the next stage on an undiagnosed 0/N."
metadata:
  evolvedFrom: "session 2026-11-16: task task-mwjcscox-j658gv (STAGE7-PXGT) in /home/iustimov/tasks/3d — reports/wp7/scr_stage7/PXGT_DIAGNOSIS.md, stage_a_pxgt.json, stage_a_pxgt_head.pt. Branch S1 = 0, S2 = 12 in both states; held-out 21.79-416.73 px vs 0.273-0.636 px floor; training rows 1.81-3.48 px."
  evolvedAt: "2026-11-16T14:46:38.369Z"
---

# Diagnose a 0/N pose gate: head-side or solver-side

A gate that ends most rows inside RANSAC looks like a solver bug. Usually it is a cloud that is
nowhere near the scene, and "fixing" the solver then buys nothing. This procedure puts the two
explanations on one table with a pre-declared cut, before anyone edits code.

Measured case this came from: a frozen-encoder + MLP scene-coordinate head, 6 training crops, 12
held-out crops of the same batch. Gate 0/12 with 10/12 ending in `RANSAC failed to find a valid model`.
Result: every held-out row sat **21.8–416.7 px** from its own targets at the ground-truth pose against
a **0.27–0.64 px** oracle floor (65×–785×), i.e. HEAD-SIDE, and the solver was exonerated.

## 1. Build the measuring path (once, additive)

Per row, compute **px@GT** — it is not the same number the gate prints:

```
X    = model's predicted XYZ for the patches the evaluator uses   # shape (N,3)
uv   = the 2-D correspondence per patch (e.g. observed-pixel centroid)
err  = norm(project(X, R_gt, t_gt, K_sample) - uv)                # GT pose, not the fitted pose
px_at_gt = {median, p95, max} of err
```

Then the **floor**, the same statistic for the row's own supervision target instead of the prediction:

```
err_floor = norm(project(target_XYZ, R_gt, t_gt, K) - uv)
```

Read the head's error **against the floor**, never against zero: a floor of 0.3 px and a head at 25 px
is 80×, and that ratio is the finding.

Compute both for **every state you might ship** (final iterate and any weight-averaged state) — the
branch must not depend on which readout you happen to prefer.

## 2. Declare the cuts before the run

- `PASS_CUT = the solver's own inlier threshold` (e.g. 3 px). Not a new constant: if the prediction is
  already an inlier at the true pose, the solver had what it needed.
- `FAR_CUT = about 3× PASS_CUT` (e.g. 10 px) = "nowhere near", whatever the solver did.

```text
S1 SOLVER-SIDE : >= K rows have px@GT < PASS_CUT  AND  that row's solve failed/left tolerance
S2 HEAD-SIDE   : >= K rows have px@GT >= FAR_CUT
S3 MIXED       : otherwise — report the per-row split, claim neither
```

The conjunction in S1 is the whole point. A row can be a solver failure *and* a 400 px cloud; that is
S2, not S1. Count S1 only where the cloud was good enough to be solved.

## 3. Run it on the SAME trajectory, and prove it

Re-run the declared recipe (or load a persisted state, see the traps) and assert field-by-field
equality with the artefact whose 0/N you are explaining: same per-row rotation/translation/inliers, same
loss rows, same gate counts. Without that check the residuals may belong to a different experiment.

## 4. Read the result honestly

- **S2 fires** → the cloud is wrong at the true pose. Do not touch the solver. The reported
  "N/M RANSAC failures" is a *consequence*: a cloud 20–400 px off has no pose to find. Say so
  explicitly, because a reader who counts RANSAC failures as solver faults will misread it.
- **Rows that do return a pose and miss by 15–110° with 12–29 % inliers** are the solver *working* on a
  wrong cloud — that is agreement with S2, not evidence against it.
- **S1 fires** → the predictions are inside the inlier threshold and the solve still failed. Now the
  solver is a blocking defect of the gate's own instrument, and it must be fixed before any gate
  verdict in either direction.
- Compare against the training rows' own px@GT: the ratio of held-out to training residual (here
  6.3–230×) separates "memorises and cannot transfer" from "cannot fit anything".

## 5. Traps that cost a retry each

- **Persist the model state with the artefact.** If the trainer writes no weights, every new readout
  costs a full trajectory (442 s here). Add `--save-head` + sha256 in the artefact, then prove a fresh
  process re-reads a row to the same number (3.4 s load + 4.1 s row, diff 0.0). This turns "no retrain"
  from an assumption into a fact — a review may assume it when it is not true.
- **Check which field is the verdict.** The artefact's top-level `gate` may be the *raw* iterate while
  the averaged verdict lives under `averaged.gate`. A run that passes on the averaged readout can still
  write `gate.passed: false` — name the authoritative field before anyone quotes a verdict.
- **The floor must come from the shipped evaluator and sampler path**, not an idealised one; otherwise
  you measure a pipeline that does not exist. Verify the floor is identical to the standalone oracle
  artefact on the same rows.
- **Diagnose, do not repair, in the same task.** S1 and S2 imply different remedies (solver fix vs
  representation/conditioning work); fixing inside the measuring task makes the number and its remedy
  inseparable.

## 6. What to write down

One table: row id | px@GT med/p95 per state | solver outcome + reason | inliers | rot/trans when a pose
came back | oracle floor | ratio to floor. Then the branch counts for each state and one sentence
naming the branch. State what the diagnosis does **not** explain (why the cloud is wrong) rather than
implying it does.
