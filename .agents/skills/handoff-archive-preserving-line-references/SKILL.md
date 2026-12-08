---
name: "handoff-archive-preserving-line-references"
description: "When replacing a root HANDOFF/README that other docs cite as `file:line`: archive with git mv (byte-identical, line numbers intact), write the replacement, and prove its links resolve."
metadata:
  evolvedFrom: "task-mwet82ne-ngh2ek: HANDOFF.md replaced by a 157-line handoff, 2026-11-11 v2 handoff archived unchanged at docs/handoffs/HANDOFF-2026-11-11.md (256 lines), commit b927a24c; AUDIT_DATA_PLANE.md cites HANDOFF.md:57/:113-115/:130/:145-146."
  evolvedAt: "2026-11-13T10:07:38.055Z"
---

# Replace a project handoff without breaking `path:line` references

Use when a root document (HANDOFF.md, README, an ADR) must be replaced, and other documents cite it as
`HANDOFF.md:57` — grep first, because a plain overwrite or an edit-in-place silently re-points every one
of those references at the new text.

## Steps

1. **Count the citations and see their form.**
   ```sh
   grep -rn "HANDOFF.md" --include=*.md --include=*.py . | grep -v reports/handoff-
   ```
   In this workspace `reports/redesign/AUDIT_DATA_PLANE.md` cites `HANDOFF.md:57`, `:113-115`, `:75` etc.
   A path reference with no line number is fine; `:57` is not.

2. **Move the file with `git mv`, never rewrite it.** Byte-identical content keeps the old line numbers
   valid, and the rename is recorded:
   ```sh
   mkdir -p docs/handoffs
   git mv HANDOFF.md docs/handoffs/HANDOFF-2026-11-11.md
   wc -l docs/handoffs/HANDOFF-2026-11-11.md   # 256 -- unchanged
   ```
   Do **not** add a banner to the archived copy: one added line shifts every cited number.

3. **Write the replacement at the old path** and, in it, say where the old file went and that citations
   mean it: "Documents that cite `HANDOFF.md:<line>` mean that file; its line numbers are unchanged, but
   the path is now `docs/handoffs/`." That is the whole fix — the citing documents need no edit.

4. **Prove the replacement's own links and paths before committing.** Relative markdown links rot silently:
   ```sh
   grep -o '](\([^)]*\))' HANDOFF.md          # or read them off
   lychee --offline --no-progress HANDOFF.md  # 16 Total, 16 OK, 0 Errors
   ```
   Also check every non-markdown path you named (`db-ui/web/static/workbench_v3.js`,
   `watermark_detector/Dockerfile`, `debug_ui/pages/5_…py`) exists — a handoff that points at a moved file
   is worse than none.

5. **Commit the three things together** (new file, archive, the case/record), then quote the commit:
   ```sh
   git add HANDOFF.md docs/handoffs/HANDOFF-2026-11-11.md docs/cases/<case>.json
   git commit -m "docs(handoff): ..."
   git show --stat --oneline HEAD
   ```
   If the record tool bumps the case revision afterwards, commit that bump separately — do not leave the
   case dirty, because `case_drift` reads the working tree.

## The failure it prevents

An overwrite re-points `HANDOFF.md:57` from "the documented hot/cold worker" to whatever now sits on line
57, and the archived file is lost. The reader of an audit then quotes the wrong sentence as evidence, and
nobody can tell which of the two documents the citation meant.
