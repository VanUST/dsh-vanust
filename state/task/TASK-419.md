---
id: TASK-419
kind: task
title: "Proof: six proofRuns on final tree (R-CHECK, R-DOC, R-DURATION, R-LEGACYFIX, R-AUTORESUME, R-CONTROL)"
status: cancelled
revision: 6
createdAt: 2026-12-16T11:29:34.044Z
updatedAt: 2026-12-16T11:36:16.636Z
acceptance:
  - text: "record proofRuns in ONE analysis_upsert call with the record's current expectedRev (expect 317, read first; if a write moves rev use the new one), patch {} for six freshly re-measured cases on the final tree: R-CHECK case trebovanie-bez-nazvannoy-proverki-otklonyaetsya-do-zapisi run mxq1n5ww-rdf5c-1 task task-mxn769sb-xejoq9; R-DOC case zaregistrirovannye-dokumenty-pishet-tolko-dokumentatsionnyy run mxq1nylx-qwksx-1 task task-mxmzcpso-llxz27; R-DURATION case otchet-analiza-sessiy-zapisyvaet-dlit"
    done: false
  - text: "report per requirement outcome (PROVEN or exact refusal code+message — the record now returns all reasons at once); expect proven 31, unverified 15, ready, errors 0; do not change text/criteria/decisions; no file edits; no restart/stop :3080/:3081/:3082; no kit-update; no commit; SHORT ≤15 lines"
    done: false
boardId: task-mxq1s0hr-sg0xo8
chore: true
choreReason: "The final code batch is applied and the six cases were re-measured on the final tree with fresh verdicts (tester task task-mxq1lgar-gx50bq); record the six proofRuns in one write so the record closes these debt requirements."
nonScope: ["no file edits", "no requirement text/criteria/decisions changes", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["record proofRuns for 6 requirements (analysis write)"]
---

Record proofRuns for six re-measured debt requirements (R-CHECK, R-DOC, R-DURATION, R-LEGACYFIX, R-AUTORESUME, R-CONTROL) in one analysis_upsert with expectedRev 317, patch {}; quote each outcome and counts; keep the record ready. Short report.
