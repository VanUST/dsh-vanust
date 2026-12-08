---
name: "measure-a-gates-own-label-floor-and-steps-curve"
description: "A gate fails on its own training rows: measure the target's own floor through the untouched evaluator, decompose the head's residual by weight and inlier, read one trajectory at several budgets, and name a pre-registered branch."
metadata:
  evolvedFrom: "task-mwjafb8i-q0nyte (STAGE7-MEMORISE): reports/wp7/scr_stage7/{stage_a_oracle.json,stage_a_memorise_3000|10000|30000.json,MEMORISE_FLOOR.md}"
  evolvedAt: "2026-11-16T13:42:08.133Z"
---

# Measure a gate's own label floor before blaming the model

Use when a localisation/pose (or any metric-gated) model fails on the very rows it trained on, and
the honest explanations compete: the supervision target is imprecise, the loss weights what the
evaluator does not, the budget is too small, or the supervision granularity is coarser than the
tolerance. The rule: **put a number under each explanation beside the untouched gate**, and declare
the branch rule before any probe number exists.

## 1. Read the evaluator and the target builder together

Find four things and write them down before measuring:
- what the evaluator consumes and whether it weights samples/points (often it does **not**);
- what the training loss weights, and with which per-point weight;
- how the target is built (e.g. mean XYZ of the observed pixels, correspondence = centroid of their
  projections — mean-of-XYZ and centroid-of-projections are **not** the same map through a
  perspective camera, and that difference is the label floor);
- whether the fitted inlier flag is a property of the *fitted* pose (it hides part of the residual)
  or of the ground-truth pose.

## 2. Oracle: the ground-truth targets through the unmodified evaluator

Feed each sample's own target as the "prediction" to the shipped evaluator/solver. No model, no
pose supplied. Report per sample: rotation, translation/scale, inlier ratio, patch count, and per
patch the residual of the target projected at the ground-truth pose vs its correspondence.

- If the targets **fail**, the target is the limiter (branch "label floor") — do not touch the model.
- If the targets pass with a large margin (e.g. 6.6x inside the bound, residual 5-10x below the
  model's), the labels are cleared and the held-out solver failures are the model's geometry, not
  the data's solvability. Say that explicitly: it changes the next task.

Implementation note: pass the target through the *same* function the gate uses
(`evaluate(batch["target"].reshape(1,-1,3), ...)`), not a private copy, and keep a shared `solve_pose`
helper so the refactor cannot change the gate — then prove it by reproducing the declared artefact
(step 4).

## 3. Decompose the trained head per patch

Per patch emit: predicted vs target XYZ, px residual of the prediction at the GT pose, px residual
of the target at the same pose, label weight, observed-pixel/point count, inlier flag at the
predicted pose **and** at the GT pose, and the 2-D spread of the observed pixels inside the cell.

Then aggregate: px-residual quantiles **by weight quartile** (this is the loss-vs-eval test), the
error **rotation decomposed on the ground-truth camera axes**, and the 2-D centroid/spread and
nearest-neighbour spacing of the evaluated cells (irregular coverage is a real PnP condition).

Keep the evaluator untouched; add this beside it. The gate's verdict must not move.

## 4. One trajectory, several budgets

Add an `--eval-at 3000,10000,30000` (or equivalent) that reads the **same** optimiser run at
checkpoints, writing one artefact per budget. It is cheaper than three runs and it is provably one
trajectory. Then assert the first checkpoint reproduces the declared artefact **field-by-field**
(all per-sample metric rows and all loss rows) — that is the proof, and it also proves a refactor
onto a shared solver changed nothing.

Checkpoint reads must not consume RNG, mutate the head or move the optimiser (no dropout sampling, no
`np.random` global draws in the read path), or the curve is no longer one trajectory.

## 5. Pre-register the branch rule, then apply it literally

Put the rule in the new config's header before the run: named branches, their conditions, and the
order of evaluation, ending in "otherwise inconclusive". Scope each test to the rows it names (e.g.
"on the failing rows") and do not move the scope after seeing the numbers. If a signal exists only
where the rule does not look, **report it as an observation** and still name the branch the rule
selects — that is the difference between a measurement and an argument.

## Traps that cost a retry

- **Axis-angle log off by two.** `v = [R21-R12, R02-R20, R10-R01] = 2 n sin(theta)`, so the log is
  `v * theta / (2 sin theta)`, not `v * theta / sin theta`. One assertion catches it:
  `exp_so3(log_so3(R)) == R` and `|log_so3(R)|` (in deg) `== rotation_angle_deg(I, R)`.
- **Channel count.** A head that predicts N channels (XYZ + confidence) must be sliced `[:, :3]`
  before reshaping to a patch grid; the reshape error is `cannot reshape array of size 288`.
- **The encoder re-checks the hub even when cached.** `timm.create_model(..., pretrained=True)`
  spent ~4 minutes in HF retries in one run and 0.46 s with `HF_HUB_OFFLINE=1`. Set it for every run
  and measure the load line once before launching a long job.
- **A loss that improves monotonically while the gate does not** is a finding, not a bug: report the
  smoothed loss (median over the last N logged rows) beside the pass count per budget.
- **Keep every pre-existing artefact's mtime.** Record the reports directory listing before the run;
  "no existing artefact moved" is a checkable claim, otherwise it is a promise.

## Evidence

Applied to task `task-mwjafb8i-q0nyte` (SCR Stage 7, six pinned rows): oracle 6/6 target pass with
0.26-0.45 px residual and 11/12 held-out; head px@GT 3.09-3.15 median with 24/48 patches over the
3 px threshold; curve 4/6 -> 3/6 -> 5/6 with the 3000 read reproducing the pinned artefact
field-by-field; footprint 1.76-2.10x the translation tolerance -> branch "grid footprint".
