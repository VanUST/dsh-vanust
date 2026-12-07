# Frozen wrong product: a sibling requirement's run refuses the close

`store.mjs` is the current `plugins/analysis/store.mjs` with one fixed defect re-introduced: the
sibling-requirement skip is removed from `admitCloseRuns`, so a run whose case names criteria of a
neighbouring requirement of the same task is refused with `case_criterion_required` instead of
being skipped.

Its directory-surface hashing is the current, fixed one. That isolation matters: with the
directory-surface defect also present, the fixture's case records would be refused earlier with
`evidence_drift`, and the sibling defect could never be reached.

`mirror.mjs`, `run-fingerprint.mjs` and `language-rules.json` are the current files the store
imports; they carry no part of the fix.

The driver `t-accept-sibling-criteria.mjs` copies these files into a temporary directory and uses
the copy as the named wrong product. The live installed profile is never read.

Do not edit these files. They are frozen control evidence, not product code.
