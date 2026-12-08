---
name: "audit-reproducible-harness-gates"
description: "Independently verify a research harness's reproducibility, seeds, contracts, negative controls and leakage without polluting the author's run logs."
whenToUse: "When asked to independently verify (not implement) a benchmark/eval harness whose artifacts, run records and gates must be reproduced."
metadata:
  evolvedFrom: "task-mw93m3gq-57auvo WP8 (WP0 synthetic harness, reports/verification/VERDICT.md)"
  evolvedAt: "2026-11-09T10:27:47.132Z"
---

# Audit a reproducible harness's gates

Use when you must verify someone else's eval harness. Do not edit their code; write only your verification report.

## Steps

1. Read the harness CLI and find where it appends run history (e.g. `RUNS_JSONL = REPO_ROOT/reports/.../runs.jsonl`). If that path is repo-root-relative and NOT the `--out-dir`, running in place mutates the author's artifacts.
2. Copy only what runs into `/tmp/verify`: `cp -a src tools configs pyproject.toml /tmp/verify/`. Run there with `--out-dir /tmp/verify/out_a`. Verify the workspace run log line count is unchanged afterwards (`wc -l reports/.../runs.jsonl`).
3. Run twice, then compare: `sha256sum` each artifact pair, `cmp` each file, and run the harness's own `verify-repro`. Byte-equal PNGs prove the plot path is deterministic too, not just JSON.
4. Prove the seed is live, not decorative: re-run with `seed+1`. Predictions and metrics must change while the same seed reproduces byte-identically.
5. Negative gates (each must be able to fail, all in /tmp):
   - tamper one metrics value -> `verify-repro` must exit 1 with a hash mismatch;
   - invalid enum / extra field / empty list -> contract validate exits 2;
   - flip a threshold via the YAML (e.g. success_range to an impossible value) -> verdict fail, exit 1;
   - delete a required threshold block -> config error, exit 2.
6. Leakage: check the query contract for GT fields (`grep -c 'gt_\|pose_gt' queries.jsonl` must be 0). GT belongs in dataset/map manifests consumed by the evaluator only — note if the same manifest would be fed to a predictor.
7. Baseline comparability: confirm one thresholds block and one evaluation function for every variant. Flag vacuous checks (a negative baseline that never makes a claim cannot fail a false-lock budget) and percentile populations that mix states (count > correct-lock-frame count means coarse frames inflate p95/max).
8. Reproduce reported numbers from metrics.json, not from the prose: first-lock index/range, distance-to-target, p50/p95/max, check dict, verdict.
9. Confirm licence/pin claims against the source: `sha256sum -c snapshots.sha256`, pinned commit via GitHub API, HF blob sha256 via `https://huggingface.co/api/models/<repo>?blobs=true` (no weight download).

## Traps

- `verify-repro` that compares `provenance` (git commit) is checkout-bound: a byte-identical rerun from a non-git copy fails with `$.provenance.git_commit: NoneType != str` while the semantic fingerprint matches. Report this as gate scope, not as a failure.
- A partial downloaded archive can be corrupt while status says only "partial": test it (`python -c "import zipfile; zipfile.ZipFile(p)"`, `7z t`). An honest partial status that omits `BadZipFile` is a reporting gap, not a deleted failure.
- The author's artifacts may be produced on an earlier commit with `git_dirty=true`. Rerun at HEAD; if bytes match, artifacts are valid, but say "clean commit not provable".
- `du -sb` vs `ls` sizes can differ by a block; do not report that as a discrepancy without checking file count.
