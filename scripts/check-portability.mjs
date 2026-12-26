/**
 * PURPOSE
 *   Check the kit's shipped sources for the platform assumptions that would break
 *   on the Linux machines this kit is deployed to, and for the packaging mistakes
 *   that would make a plugin work from a checkout but fail once installed.
 *
 *   It also checks the plugin INVENTORY: `plugins/inventory.json` must agree with the
 *   tarballs on disk, each plugin's source directory and `SOURCE-NOTICE.md`, its
 *   packing entry point, its mounted profile row and its mention in `README.md`, and a
 *   snapshot's declared entry point must exist so the package is complete, not a shell.
 *   The count is what drifted — the kit described itself as shipping one plugin, then
 *   three, while four tarballs were installed and four rows mounted — and a prose
 *   count that nothing checks is how a document stays confidently wrong.
 *
 *   Finally it checks that each tarball still AGREES WITH ITS SOURCE. A repacked
 *   tarball keeps its filename, and a stale one installs the same old bytes into every
 *   profile while the checkout shows the new code — so an installed copy and the tree a
 *   reviewer reads can disagree with nothing failing. Every packed file must exist in
 *   the source directory and, except for `package.json`, be byte-identical to it.
 *
 *   The kit runs on 2x Linux and 1x Windows, but everything in it is authored on
 *   the Windows machine. That asymmetry is exactly how a `C:/` prefix or a
 *   backslash-splitting regex survives review: it works everywhere the author
 *   looks. These checks are mechanical because review is not.
 *
 *   The packaging checks matter for a second reason. An installed plugin resolves
 *   its imports through the profile it lands in and only receives the files
 *   `package.json` `files` lists — so a module that exists in the checkout and is
 *   absent from that list produces a plugin that boots in development and fails in
 *   production, which is the worst possible ordering.
 *
 * INPUTS
 *   None. The kit root is derived from this script's location; every file it
 *   examines is committed - source, or the bundle that source produces.
 *
 * OUTPUTS
 *   One line per check on stdout (`PASS`/`FAIL` with the offending file and line),
 *   a count, and exit 0 when everything passes or 1 when any check fails. Nothing
 *   is written into the kit: a bundle check rebuilds in a temporary copy, the only
 *   process the run spawns.
 *
 * KEYWORDS
 *   portability, linux, windows, path separators, packaging, files list, cross-platform
 *
 * BEHAVIOUR ON EDGE CASES
 *   - A source directory that does not exist is reported as a failure rather than
 *     skipped: a check with nothing to read is not a passing check.
 *   - A `package.json` that cannot be parsed is reported with its path.
 *   - A tarball that cannot be read or parsed is reported as its own finding, never as
 *     an empty comparison that passes.
 *   - An inventory with no plugin rows FAILS: comparing nothing against nothing is what
 *     printed "0 plugin rows agree" on an empty file.
 *   - A commented-out profile row is not a mounted row: the patch is stripped of whole-line
 *     comments before it is searched for an id row.
 *   - The run carries its own NEGATIVE CONTROL (negative-control:empty-and-commented-inputs-refuse):
 *     a comment-only patch, an empty inventory and a real row are pushed through the same
 *     predicates, and the run fails when the empty ones are accepted or the real one is rejected.
 *   - A line is reported once even when several patterns match it, so the output
 *     stays readable as the codebase grows.
 */

import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, posix, relative, resolve, sep } from 'node:path'
import { fingerprintCopyProblems } from './run-fingerprint-copies.mjs'
import { languageRulesCopyProblems } from './run-language-rules-copies.mjs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { inspectInstallerSteps } from './lib/installer-steps.mjs'
import { shippingProblems } from './lib/shipping-rule.mjs'

import { runBundleChecks } from './lib/portability/bundles.mjs'
import { runPackageChecks } from './lib/portability/packages.mjs'
import { runSourceChecks } from './lib/portability/source.mjs'

const results = []

/**
 * Records one check's outcome.
 *
 * @param id - Check identifier.
 * @param pass - Whether it passed.
 * @param note - Human-readable detail; must name the offender when it failed.
 */
function check(id, pass, note) {
  results.push({ id, pass, note })
}
// The three parts run in order; each records into the same results list, so output order
// and the exit code stay those of the single-file script.
runSourceChecks(check)
await runPackageChecks(check)
await runBundleChecks(check)

// ── report ─────────────────────────────────────────────────────────────────
const failed = results.filter((entry) => !entry.pass)
for (const entry of results) {
  process.stdout.write(`  [${entry.pass ? 'PASS' : 'FAIL'}] ${entry.id}\n`)
  if (!entry.pass) process.stdout.write(`         ${entry.note}\n`)
}
process.stdout.write(`\n  ${results.length - failed.length}/${results.length} portability and packaging checks passed\n`)
process.exit(failed.length === 0 ? 0 : 1)

