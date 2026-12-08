---
name: "godot-at-ceiling-file-gains-a-seam"
description: A Godot production file at the 500-line ceiling needs a small feature: choose the sanctioned path (probe case module, or LINE_CEILING_DEBT with a precise reason) and keep check-docs green.
metadata:
  evolvedFrom: "task-mw9du5c5-uawk2t (class fantasy wave): HEAD weapon_rig.gd and draft_level_up.gd were exactly 500 lines; check-docs failed UNEXCUSED after the seams, probe_class.gd went 479->521 and was split into class_passive_case.gd, probe_class_fantasy.gd landed at 501 and needed one blank line removed, and reference_builds.gd failed the inline-doc-defer rule for a .md path. Fixed, check-docs 42110 checks ok, math-full 72/72."
  evolvedAt: "2026-11-09T20:32:17.268Z"
---

# Add a seam to a file already at the 500-line ceiling (this Godot project)

The failure this prevents: `check-docs` turns red with
`line-ceiling: UNEXCUSED <file> N lines, not listed in LINE_CEILING_DEBT` after a small,
correct feature is added, and you either delete documentation to squeeze lines or refactor at
the deadline.

## 1. Measure HEAD before you edit, not after

```sh
git show HEAD:domain/combat/weapon_rig.gd | wc -l      # 500 => already at the ceiling
wc -l domain/combat/weapon_rig.gd                      # after your edit
```

A file that was 479 at HEAD has room; a file that was exactly 500 does not. Check every file you
touch.

## 2. Pick the sanctioned route by file kind

- **Probe/tool under 500 that your new case pushes over**: split the case into a sibling module, do
  not add debt. `tools/class_passive_case.gd` with `class_name ClassPassiveCase`, a static
  `run(...) -> Dictionary` shaped `{ok, failures, evidence}`, its own four-line doc header, reached by
  `preload` from the probe. The probe's file drops ~40 lines, the module needs no `probe-list.mjs`
  entry (it is not `probe_*.gd`), and `check-dead` is satisfied by the preload.
- **Production file already at exactly 500**: add one entry to `LINE_CEILING_DEBT` in
  `tools/check-docs.mjs`, with a reason that names what the file owns, what the new seam is, and that
  the next change should split it. Do not delete unrelated documentation. Do not refactor a
  simulation file at the end of a task.
- **A brand-new probe at 501**: remove one blank line; do not create a debt entry for a file you just
  wrote.

## 3. check-docs also rejects a document path in an inline comment

`check-docs` fails `inline doc defers to a document` when a `##` header line names a `.md` path
(e.g. `## OUTPUTS: ... reports/classes/reference_builds.md`). Keep paths out of `##` lines; say
"the report directory" in the header and put the exact path in the Markdown report itself.

## 4. Verify the two checks alone before the full gate

```sh
node tools/check-docs.mjs            # exit 0, JSON {"event":"test.docs",...,"verdict":"ok"}
node tools/check-dead.mjs --limit 0 --strict
```

Then run `math-full` once on a quiet tree and quote
`{"event":"math.summary","steps":N,"ok":N,"failed":[]}`.

## 5. Negative control the new gate probe

Before reporting green, mutate the production seam (here: drop `context.ward_bonus` from
`SmashCircle._activate`), run the probe by hand, confirm exit 1 and a failure naming the seam, then
restore from a workspace backup (not `/tmp`, which is per-command) and re-run for exit 0.
