// Part 3: bundle freshness and the plugin shipping rule.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { fingerprintCopyProblems } from '../../run-fingerprint-copies.mjs'
import { languageRulesCopyProblems } from '../../run-language-rules-copies.mjs'
import { shippingProblems } from '../shipping-rule.mjs'
import { KIT } from './common.mjs'
import { clientBundles } from '../client-bundles.mjs'

export async function runBundleChecks(check) {
// ── generated language rules ───────────────────────────────────────────────
// The glossary is the only editable source; the analysis package carries the canonical generated
// bytes and the two lint owners carry copies. A drifted copy would lint by a different dictionary.
{
  const problems = languageRulesCopyProblems(KIT)
  check(
    'language-rules:copies-identical',
    problems.length === 0,
    problems.length === 0 ? 'analysis canonical rules and its copies agree' : problems.join(' | '),
  )
}

// ── shared run fingerprint copies ─────────────────────────────────────────
// One source in the case library, two byte-equal copies the analysis record and the state core
// import. A drifted copy would ship a matrix that disagrees with the run measurement.
{
  const problems = fingerprintCopyProblems(KIT)
  check(
    'fingerprint:copies-identical',
    problems.length === 0,
    problems.length === 0
      ? 'analysis and project-state copies match the case library source'
      : problems.join(' | '),
  )
}

// ── bundle freshness (W2-T3 designmap, W9-T1 panel) ───────────────────────
/**
 * Is the COMMITTED bundle the one its source produces?
 *
 * Build in a temporary copy. Only a byte match permits counting the bundle
 * as a faithful copy of its authored source. An alternate comparison root
 * (the row's envVar) lets us exercise stale and missing outputs safely.
 *
 * @param options.sourceDir - Kit-relative plugin directory holding build-client.mjs.
 * @param options.bundleRoot - Directory holding the committed artifacts under test.
 * @param options.artifacts - Artifact paths, relative to both directories.
 * @returns The problems, naming the file whose bytes differ; empty when the bundle is fresh.
 */
function bundleProblems({ sourceDir, imports = [], bundleRoot, artifacts }) {
  const skip = artifacts.map(file => file.split('/')[0])
  const env = sourceDir === 'plugins/project-state-panel'
    ? { DSH_PANEL_ESBUILD: join(KIT, 'plugins/designmap/package.json') } : {}
  const source = join(KIT, sourceDir)
  if (!existsSync(join(source, 'build-client.mjs'))) return [sourceDir + '/build-client.mjs is missing, so the committed bundle cannot be rebuilt']
  const scratch = mkdtempSync(join(tmpdir(), 'dsh-bundle-'))
  const temp = join(scratch, sourceDir)
  try {
    // Preserve the actual sibling imports, not a second copy of their sources in the kit.
    mkdirSync(temp, { recursive: true })
    for (const file of imports) cpSync(join(KIT, file), join(scratch, file))
    for (const name of readdirSync(source)) {
      if (name === 'node_modules' || skip.includes(name)) continue
      cpSync(join(source, name), join(temp, name), { recursive: true })
    }
    const modules = join(source, 'node_modules')
    if (existsSync(modules)) symlinkSync(modules, join(temp, 'node_modules'), 'junction')
    execFileSync(process.execPath, [join(temp, 'build-client.mjs')], { cwd: temp, stdio: 'pipe', env: { ...process.env, ...env } })
    const problems = []
    for (const name of artifacts) {
      const committed = join(bundleRoot, name)
      const fresh = join(temp, name)
      if (!existsSync(committed)) {
        problems.push(name + ': missing from the committed bundle')
        continue
      }
      if (!existsSync(fresh)) {
        problems.push(name + ': the builder did not produce it')
        continue
      }
      if (Buffer.compare(readFileSync(committed), readFileSync(fresh)) !== 0) {
        problems.push(name + ': the committed bytes differ from a fresh build, so the bundle is stale')
      }
    }
    return problems
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

for (const bundle of clientBundles) {
  const id = bundle.sourceDir.split('/').at(-1) + ':bundle-fresh'
  const root = process.env[bundle.envVar] === undefined
    ? join(KIT, bundle.sourceDir)
    : resolve(process.env[bundle.envVar])
  try {
    const problems = bundleProblems({ ...bundle, bundleRoot: root })
    check(
      id,
      problems.length === 0,
      problems.length === 0 ? bundle.sourceDir + ': output matches a fresh build' : problems.join(' | '),
    )
  } catch (error) {
    check(id, false, 'could not rebuild the ' + bundle.sourceDir + ' bundle: ' + (error instanceof Error ? error.message : String(error)))
  }
}

// ── plugin shipping rule (W2-T4) ──────────────────────────────────────────
// The rule is stated once, in scripts/lib/shipping-rule.mjs; this check reads it instead of
// restating it, so a files list and the check cannot drift apart.


{
  const problems = shippingProblems(KIT)
  check(
    'plugins:files-match-shipping-rule',
    problems.length === 0,
    problems.length === 0
      ? 'every plugin files list is literal, exists on disk and covers the entry import closure'
      : problems.join(' | '),
  )
}

// ── report ─────────────────────────────────────────────────────────────────
}
