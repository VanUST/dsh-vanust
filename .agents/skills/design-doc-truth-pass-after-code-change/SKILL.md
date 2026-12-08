---
name: "design-doc-truth-pass-after-code-change"
description: "When shipped code has moved past a design/contract doc: correct the doc from source, mark stale reports historical instead of rewriting their numbers, and prove every cited path exists."
whenToUse: "A design doc still describes a rule the code deleted (or omits a rule the code follows), and the brief forbids touching code/config: documentation-only correction with evidence."
metadata:
  evolvedFrom: "Session 2026-11-13, task task-mweyfhbj-wob906 (DOCS-ZENITH): docs/design/canonical_scene_frame_and_validity.md §2.2 corrected to src/geometry/canonical_frame.py (plane_normal_mode, 10°/60°/0.10, tilt_from_camera_deg); new docs/design/render_contract.md from configs/experiments/tiers.yaml + src/rendering/postfill.py; four pre-fix reports banner-marked historical; research-first refused the new doc file until research_waive (docs.opencv.org 403)."
  evolvedAt: "2026-11-13T12:39:14.437Z"
---

# Design-doc truth pass after a code change

Use when a design/contract document is behind the shipped code and the brief is documentation-only.
The failure this prevents: the doc teaches a deleted rule, the next session re-derives it, and
historical reports keep quoting numbers that no longer mean the same thing.

## 1. Read the shipped rule, not the report describing it

- Read the implementation first (`grep` the class/config/threshold names, then read the function).
  Quote exact field names and defaults: a doc that says "15 deg" when the code has
  `mode_cone_deg=10, prior_cone_deg=60, min_mode_share=0.10` is the bug being fixed.
- Read the fix report for measured before/after numbers and the report path. Never invent a number;
  if the report has no number, write "unmeasured" and say where it will land.
- Re-read the implementation again before you finish: a shared tree means another agent may change
  a default mid-task (observed: `max_area_pct` 0.2 -> 0.5 while writing). Cite the value you last
  verified and note the churn in the report.

## 2. Correct the doc in place, keep the old rule as history

- Replace the estimator section with the shipped algorithm, numbered exactly as the code runs:
  inputs, cone/seed/cap values, accept-vs-fallback, metadata fields, thresholds.
- Keep the deleted rule in a short **"Deleted rule"** paragraph: what it did, *why it was wrong in
  observable terms* (not "it changed"), and the measured consequence. This is the sentence a future
  reader needs more than the new algorithm.
- Define renamed metrics explicitly and say old numbers are not comparable. Example:
  `planarity` = fraction of normals within the 10 deg mode cone; the old planarity was a 30 deg
  inlier band against the camera seed, so old 0.40 vs new 0.279 mean different things.
- Update fallback tables and downstream-contract paragraphs at the same time; a rule is usually
  repeated in the fallback row and in the metadata list.

## 3. Mark historical reports; do not rewrite their numbers

- `grep -rn --include=*.md "<old term>" docs/ reports/` — the `--include=*.md` matters: generated
  JSON/HTML in `reports/` can be hundreds of KB per line and will flood the output.
- For every report written before the fix that states the old value as current, add one banner
  after the title: historical date, what changed, why the old numbers are not comparable, and the
  fix report path. Do not edit its tables.
- The fix report itself may name the old rule; that is the root-cause evidence, not drift. Leave it,
  and say so in your report so the orchestrator knows the hit is intentional.

## 4. Prove the doc's references

Design docs usually cite paths in code spans, so a link checker verifies nothing:
`lychee --offline docs/design/*.md` reports `0 Total` links. Verify with a loop instead:

```bash
for p in <every cited path>; do test -e "$p" && echo "OK $p" || echo "MISSING $p"; done
```

Any MISSING line is a broken reference the next session will follow.

## 5. Write the companion contract with the sources named

When a rule lives only in a config + module docstring + report, a contract doc earns its place only
if it states: the config block verbatim, each step in execution order, the measured reason for each
default/cap, what is display-only vs supervision, who reads the config, and the change discipline.
Put "if this disagrees with <file>, the file wins" at the top.

## 6. Close out

- Report which paths existed before and after, the grep command + hit list, and every number's
  source file.
- If the missing-tool/gate trap bit you (new-file write refused by a research gate, docs site 403),
  state the waiver/reason in the result rather than silently retrying.
