---
name: "audit-register-built-rows-evidence"
description: "When a feature register claims N BUILT rows and each cites a case, requirement, drive or STAND proof: audit the evidence chains read-only and find the overstatement."
whenToUse: "Use when asked whether a register's BUILT status is supported by its cited evidence, or after a register's BUILT count jumps (e.g. 31 -> 65 in one pass). Read-only: do not edit the register, cases or product, and do not re-run proofs."
metadata:
  evolvedFrom: "Task task-mwklebma-ikyraf, 2026-11-17: docs/UI_FEATURE_REGISTER.md 65 BUILT rows; 53 sampled, 24 supported / 18 partly / 11 unsupported; 14 broken pointers; all 3 cited cases unverified."
  evolvedAt: "2026-11-17T11:19:32.441Z"
---

# Audit a register's BUILT rows against their evidence

A register written by the same pass that built the feature will grade itself. This procedure finds
where a `BUILT` row's cited evidence does not reach the grade. Read-only: no edits, no re-running
proofs, no product measurement.

## 0. Pin what you read

```bash
md5sum docs/UI_FEATURE_REGISTER.md; wc -l docs/UI_FEATURE_REGISTER.md
ls -l --time-style=+%F_%H:%M docs/UI_FEATURE_REGISTER.md; date '+%F %H:%M %Z'
```
Other roles edit the register while you audit. Record the md5 and the time; re-hash at the end and say
if it moved. Check the header date: "As of 2026-11-16 21:35" with 17th evidence in the cells is a stale
header, not a typo.

## 1. Parse the rows, do not eyeball them

Tables are 8 columns: `ID | Feature | Required behaviour | Citation | Status | Evidence | Deploy | Proof`.
Parse `^| ` lines, keep rows where cell 0 matches `[A-Z]{1,2}\d+` and there are exactly 8 cells; count
`Status == BUILT`. Build a dict `{id: row}` so every later check names the row.

## 2. Classify the Proof cell (the provenance is the finding)

Bucket every BUILT row: `case <id>`, `R#`, `STAND …`, `dev … audit`, `unchanged`/`not re-audited`,
`dev drive …`. Count them. Then count the mismatch that matters: rows with `Deploy: stand` whose
Proof has no STAND observation (the Deploy definition is usually "visible on the deployed stand
today"). In the 2026-11-17 register: 44 stand, 39 without a STAND token, 45 resting on one dev audit.

## 3. Case-cited rows: open the JSON, check status first

```bash
ls docs/cases/<id>.json && python3 -c "import json;d=json.load(open('docs/cases/<id>.json'));print(d.get('status'),d.get('automated'),d.get('evidence'))"
```
A case is a requirement record, not a proof. `status: unverified` with `evidence: {}` cannot make a row
`BUILT`. Then compare `requirement` + `expected` with the row's required behaviour: a case that tests a
neighbouring feature does not support the row. In the 2026-11-17 register all three cited cases were
`unverified`, and one called "the finish itself is proven by case …" expected only the finished event +
queue, not the decision rows/freeze the row required.

## 4. Requirement-cited rows: acceptance must cover THIS row

Open `docs/analysis/dbui-feature-completion.json`, find the requirement, read `text` + `acceptance`.
Ask: does the acceptance sentence describe this row's behaviour, or a neighbouring one? Watch for
acceptance written from an expectation rather than an observation. Example: R3's "100 tracks -> 2 lanes"
was backed by `reports/synthetic-tracks-fixture-2026-11-16.md`, which says "**Proved by API, not by a
number in the UI**" and hands the UI check to the UI role — so the requirement covered the row's subject
but not its evidence. Requirement records often have no `evidence`/`artefact` field: say so.

## 5. Resolve every file:line pointer mechanically

```python
roots = ['', 'db-ui/web/static/', 'db-ui/web/templates/', 'db-ui/api/', 'db-ui/core/', 'debug_ui/', 'scripts/', 'reports/', 'docs/']
```
For each citation, resolve the path, check the line is in range, and print the cited line. Then ask
whether it contains a keyword from the row. After one day of template/JS edits the lines drift; in the
2026-11-17 register 14 pointers were stale (a blank line cited as a finish route, `:2307` for a listener
at 2372, `:2483` for a function at 2880, `:46-52` for a block now at 65-86). Cite the actual line.

Also check numbers against the cited JSON, not against the design document that paraphrases it: the
register repeated "1388×701 = 75.1 %" from S1 while its own cited `p0_layout_verify.json` said
"1388×707 = 75.7 %".

## 6. STAND claims: an observation, not a deployment

A stand claim needs a report with the observed URL/selector/values and a PASS/FAIL line. A deploy
journal proves deployment, not observation; and check the deploy's own probes are fail-capable — a probe
asserting "body contains `<html`" cannot fail for a wrong page. Count how many STAND tokens name a
report: only 3 of 13 in the 2026-11-17 register.

## 7. Apply the register's own rules

Find the "Proof vs Status" rule (often: "a PRESENT verdict whose own observation admits a gap is
graded PARTIAL, not BUILT") and test every row whose own cells admit "not exercised", "not observed",
"not testable", "unwaited", "not re-audited". In the 2026-11-17 pass M18, H10 and W13 admitted a gap
and were still BUILT — the strongest single finding, because it needs no external evidence.

## 8. Separate the two kinds of missing evidence

If the evidence is missing, open the code: `axisZoom`, `#wb-float`, the export route may exist. Report
**"evidence missing, feature present"** (a row to downgrade to PARTIAL, not a missing feature) as a
different finding from **"evidence missing, feature absent"**. When a cited case/report exists but
proves only part, say which part.

## 9. Report

Table: `id | claimed | evidence class | supported/partly/unsupported | reason`. Then broken pointers with
the actual line numbers, then the pattern (inherited evidence: one dev audit, one unverified case, one
requirement acceptance, one README), then the recommendation. Decide over- vs under-statement with
counts: 11 unsupported + 18 partly of 53 sampled is overstatement; stale `tree-only` after a whole-tree
deploy is the smaller understatement.

## Failure this prevents

Accepting 65 BUILT rows that were assembled from one dev run, three unverified cases and a README; and
building the next batch on a work list whose pointers no longer resolve. The audit costs read-only
minutes; a wrong BUILT row costs a deploy and a reviewer session.
