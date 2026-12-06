# Frozen wrong product: directory surface read as a file

`store.mjs` is the current `plugins/analysis/store.mjs` with one fixed defect re-introduced:
`surfaceHashOf` reads the surface path as a file, so a directory surface (`plugins/analysis/`)
hashes as `null` and a fresh green run is refused with `evidence_drift`.

`mirror.mjs`, `run-fingerprint.mjs` and `language-rules.json` are the current files the store
imports; they carry no part of the fix.

The driver `t-accept-surface-directory.mjs` copies these files into a temporary directory and uses
the copy as the named wrong product. The live installed profile is never read: after the fixed
build is installed there it no longer exhibits the defect.

Why not the committed `dab9b364b4a9d8bbe06dccc07bfffc4bad69bc6d:plugins/analysis/store.mjs`:
that store predates the `source.kind` / `source.message` / `source.document` fields the case
fixtures now carry, so it refuses the fixture itself with `invalid_record` (`unknown key "kind"`)
before reaching the defect. A red measured against it would fail on fixture preparation.

Do not edit these files. They are frozen control evidence, not product code.
