#!/usr/bin/env node
/**
 * PURPOSE
 *   Prove the presentation plugin before anyone claims a deck works: the renderer
 *   contract (one standalone file, five themes, fragments, print), the negative
 *   controls that must be refused, and the document as a browser actually shows
 *   it — including inside the `iframe sandbox="allow-scripts"` frame the Sidebar
 *   document preview mounts, which is the only environment a reader opens.
 *
 * WHAT IT ASSERTS
 *   - the deck renders with no errors and holds every slide it was given;
 *   - the file needs no network: no `src=`, no `@import`, no `url(`, no http(s)
 *     reference, one classic inline script and no module script;
 *   - five themes render, each sets its own `data-theme` and a different accent;
 *   - print is a slide per page: `@media print`, `@page` and `break-after:page`;
 *   - NEGATIVE CONTROLS: an empty spec is `ok:false` with an error and no file;
 *     a broken slide type is `degraded` with the slide index named; a donut with
 *     no positive value is an error, and the rest of the board still renders;
 *   - the board draws all four chart kinds with no external asset;
 *   - CHROMIUM: no console error, arrows change the slide, a fragment appears on
 *     the first advance and the slide changes on the second, `o` opens the
 *     overview, `n` opens the notes, print media keeps every slide visible;
 *   - the same deck runs inside `iframe sandbox="allow-scripts"` (opaque origin):
 *     a script still runs, no storage and no network are needed.
 *
 * INPUTS
 *   --out <dir>     artifact directory (default reports/presenter-proof)
 *   --json          print a machine-readable summary instead of the table
 *   --no-browser    renderer checks only (a control for a machine without Chromium)
 *
 * OUTPUTS
 *   One line per check, then a PASS/FAIL summary; exit 0 when every check passed,
 *   1 when one failed. Screenshots and the rendered HTML stay in <out>.
 *
 * COVERS (one case, several requirements — the batch rule of the case library):
 *   REQ-155 preset presenter, REQ-156 presentation tool, REQ-157 dashboard tool,
 *   REQ-158 role tool surface, REQ-159 this proof, REQ-160 the prefix-caching deck,
 *   REQ-161 packaging gates, REQ-162 second-server proof, REQ-163 offline document.
 *   A case protects the behaviour; `REQ-160` is its primary requirement.
 *
 * NEGATIVE CONTROL
 *   CASE_NEGATIVE_CONTROL=before-axis-fix replays the pre-fix chart gutter (a constant
 *   62 px) so the axis-fit check fails and the process exits 1: the case library needs a
 *   measured red before a green counts as verification.
 *
 * KEYWORDS
 *   presentation, deck, dashboard, renderer, proof, playwright, print, sandbox.
 */
import { OUT, JSON_ONLY, NO_BROWSER, checks, check } from './lib/presentation/context.mjs'
import { renderArtifacts } from './lib/presentation/render.mjs'
import { proveInBrowser, chartAxisFits } from './lib/presentation/browser.mjs'
const files = renderArtifacts()
chartAxisFits()
if (!NO_BROWSER) {
  try {
    await proveInBrowser(files)
  } catch (error) {
    check('browser: the run completed', false, error.message)
  }
} else {
  check('browser: skipped by --no-browser', true)
}

const failed = checks.filter((entry) => !entry.ok)
if (JSON_ONLY) {
  console.log(JSON.stringify({ ok: failed.length === 0, total: checks.length, failed: failed.length, checks }, null, 2))
} else {
  console.log(`\n${failed.length === 0 ? 'PASS' : 'FAIL'} — ${checks.length - failed.length}/${checks.length} checks, artifacts in ${OUT}`)
}
process.exit(failed.length === 0 ? 0 : 1)
