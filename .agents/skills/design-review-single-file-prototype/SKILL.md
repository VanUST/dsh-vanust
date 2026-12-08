---
name: "design-review-single-file-prototype"
description: "Measured design pass on one self-contained HTML prototype: baseline audit, before/after shots with pixelmatch, fixes, critique beside the file."
whenToUse: "When the brief is \"design pass / critique and improve\" on one self-contained HTML prototype or mockup and the result must be measured and shown in a real browser, with before/after evidence."
metadata:
  evolvedFrom: "task task-mwjhbya3-55yo5o — db-ui prototype design pass, 2026-11-16"
  evolvedAt: "2026-11-16T16:55:41.860Z"
---

# Design-review a single-file HTML prototype (measured, not asserted)

The artifact is one HTML file opened from `file://`. The ask is judgement **and** fixes, with proof.
Work in this order; every claim ends as a number from a browser run.

## 0. Baseline before touching anything
1. `cp prototype.html /tmp/dp/before.html` and record `sha256sum` + byte count. The file is usually
   untracked, so this copy IS your red-first baseline.
2. Write one audit script (`/tmp/dp/audit.mjs`) using the kit's pinned libs, not a new install:
   `import { chromium } from '<kit>/.tools/node_modules/playwright-core/index.mjs'` and
   `import AxeBuilder from '<kit>/.tools/node_modules/@axe-core/playwright/dist/index.mjs'`.
   Launch `chromium.launch({ executablePath: '~/.cache/ms-playwright/chromium-<n>/chrome-linux64/chrome' })`
   — plain `playwright-core` has no browser of its own.
3. Per screen per theme, record: axe violations (wcag2a/aa, 21a/aa), every text pair's WCAG ratio
   (fg computed colour, background resolved by walking ancestors and alpha-blending), font sizes < 12 px,
   chars-per-line (width of the widest line rect ÷ average glyph width from `canvas.measureText('н'.repeat(90))`),
   clipped containers (`scrollHeight > clientHeight` where overflow is hidden/auto), and page h/v scroll.
4. Shots from the baseline file: `before-<screen>-<theme>.png` at a pinned viewport (1440×900, DPR 1).

## 1. Judge, then fix — the levers that actually move a prototype
- **Type floor 12 px.** Production tokens often ship a 10 px step (`--ui-text-2xs`) used for table headers
  and chips; a prototype that repeats it is unreadable. Set a floor, list the sizes in use before/after.
- **One spacing scale (4/8/12/16/24/32).** Kill 1/3/6/10/14 px gaps. Toolbars get label-above-control
  columns so all labels sit on one line and all controls on the next.
- **One accent fill per screen = the primary action.** A repeated "Open" button per card, two primaries
  (header + card), or an accent-filled *selected chip* all destroy it. A selected chip can be accent
  border + ink text instead of a fill — but that is a design-system change: report it, do not smuggle it.
- **Density contrast is deliberate.** Gallery = big poster + air; queue = 30–34 px rows, one line per cell,
  numbers right-aligned `tabular-nums`.
- **Hierarchy by surface, not borders.** Interactive cards on `--ui-surface`, "facts" cards recessed on
  `--ui-panel`, the decision card carries one accent left rule. Space groups better than dividers.
- **The picture area keeps its own palette** (stage dark in both themes) and therefore its own annotation
  colour; see traps.
- **Russian typography:** glue 1–3 letter prepositions/conjunctions to the next word with U+00A0 in text
  nodes only (split on tags, skip `<style>/<script>/<kbd>/<code>/<title>`; use `(?<![\w])` and `(?<!из-)`
  so "из-за" is not broken, and include `/` in the lookahead so "как /media" glues too); add
  `p, li { text-wrap: pretty }` for orphans.
- **Fixes must not change IA.** Same screens, same sections, same switcher. Data-truth errors you find
  (a strip whose geometry disagrees with its own frame labels, a "144 кадра" on a 0–119 range) are in
  scope; new screens are not.

## 2. Re-run everything and diff
`node diff.mjs before.png after.png diff.png` with pixelmatch 8 + pngjs from the kit; quote
`changedPct` per screen. Re-run axe, the contrast table and the typography checker until red → green.

## 3. Deliver
- a critique **beside** the prototype (`docs/prototypes/<name>-design-review.md`) with: verdict, measured
  before/after table, the measured contrast pairs for both themes, per-screen "what was wrong / what
  changed", what was deliberately not changed, what could not be verified;
- `<name>/review/` with before/after pairs (3–4 screens × 2 themes is enough), diffs, and the machine
  JSONs (`audit-before.json`, `audit-after.json`, `contrast.json`, `load-proof.json`);
- record a documented-only case whose gate is a JSON check over the committed audit, and show it exit 1 on
  the baseline file and 0 on the fixed one.

## Traps (each cost a retry here)
- **`page.goto('file://x.html#s-screen')` does not re-run the page's `show()`** when only the hash differs:
  the document is not reloaded, so a loop over screens silently screenshots the *same* screen. Load once,
  then call `window.show(id)` in `page.evaluate`. Detect it by identical byte sizes across supposed
  different shots.
- **`location.hash = id` inside `show()` steals focus** to the newly focusable panel, which breaks a
  roving-tabindex tablist (ArrowRight stops working). Use `history.replaceState(null,'','#'+id)` and do
  not set `tabindex` on every panel.
- **axe needs `browser.newContext()`** (`@axe-core/playwright` throws otherwise).
- **A text pair on a CSS gradient is unmeasurable** — the background resolver returns the nearest solid
  colour (here white → 1.17:1). Treat "text on a decorative gradient" as a defect to remove, not a number
  to quote.
- **Light-theme semantic tones fail inside an always-dark stage**: e.g. warn 2.59, danger 2.49, accent
  4.23 on `#0b0f14`. Give the stage its own `--ui-stage-*` tokens and move any range strip / ruler out to
  chrome where the theme's tones work.
- **Control edges need 3:1, not the card border's 3.08**: `--ui-line` on `--ui-panel` is 2.65/2.89 — add
  `--ui-line-strong` and use it only for interactive borders.
- **A fixed-height workbench** (640 px in a 900 px viewport) both clips its inspector and leaves dead
  space. Measure the element's top edge and set the height from `innerHeight`; a wrapped tab bar changes
  that offset between 1280 and 1440.
- **Before/after pairs are worthless if the "after" was never re-shot** after the last edit: re-run the
  shot batch after every fix, and re-check the file size/mtime list at the end.
- **Editing Russian copy with a script:** U+00A0 makes literal `str.replace` patterns fail silently. Build
  patterns with `re.escape(lit).replace(' ', r'[\s\u00a0]+')`, and write the file in small steps — one
  failed `assert` at the end throws away every edit in the same script run.

## Evidence of this procedure
Task `task-mwjhbya3-55yo5o` (DESIGN, autolabel_pipeline, 2026-11-16): `docs/prototypes/db-ui-prototype.html`
719→1031 lines, axe 2→0, contrast failures 3→0, clipped 2→0, text <12 px 720→0, lines >90 chars 8→0,
review in `docs/prototypes/db-ui-prototype-design-review.md`.
