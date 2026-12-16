/**
 * PURPOSE
 *   Make the no-autotest ruling mechanical at the point a test file is written - and make the
 *   TESTER role's write surface mechanical too.
 *
 *   The rule is not "no tests ever"; it is "no pointless tests". The guard cannot judge quality,
 *   so it requires the writer to state the production behavior and the failure the test prevents
 *   in a `PROOF:` header. A trivial test can still fake the header; human review remains the real
 *   check. This is friction in the right place, not proof by itself.
 *
 *   ROLE SCOPES (P1). The independent acceptance tester must not be able to "fix" what it is
 *   testing: with no write scope it could edit the product and then find it green. A role listed
 *   in `roles` may write ONLY paths matching its `allow` patterns; anything else is refused with
 *   `WRITE_SCOPE` before the tool runs. A path that IS a test still needs its PROOF header, so the
 *   scope and the header are two gates, not one.
 *
 * INPUTS
 *   Config (all optional):
 *     mode          "deny" (default) or "warn".
 *     required      header markers. Default PROOF, Behavior, "Fails when".
 *     allowPaths    absolute or workspace-relative path prefixes to leave alone.
 *     testPattern   override the built-in test-path regular expression.
 *     roles         { <preset>: { allow: [<path prefix or glob>] } }: the write scope of a role.
 *
 * OUTPUTS
 *   One `tools/pre-execute` waterfall listener. It calls `next()` for every allowed call, so later
 *   listeners keep their say. A denied write returns the registry's `{ kind: 'deny', reason }`
 *   decision and never reaches the tool.
 *
 * KEYWORDS
 *   no autotests, proof, test guard, tools/pre-execute, write, edit, PROOF header, write scope,
 *   tester role
 *
 * ACCEPTS: R-CHAIN
 * PROOF: node scripts/chain-proof.mjs
 *
 * BEHAVIOUR ON EDGE CASES
 *   - Only `write` and `edit` are inspected. A shell command that creates a file is outside this
 *     seam (and the TESTER's shell is a documented caveat: the scope is a write/edit guard).
 *   - An edit to a test file that already carries the header is allowed, so legacy files are not
 *     trapped.
 *   - A path outside a session workspace is read only to check its existing header; a read failure
 *     is treated as "no header", never as a crash. For a scoped role a path outside the workspace
 *     is OUTSIDE the scope and is refused.
 *   - `mode: "warn"` logs and allows, so a team can trial the rule before it can block work.
 *   - A non-test path, or a call with no file path, passes through untouched for an unscoped role.
 */

import { statSync } from 'node:fs'
import { createRequire } from 'node:module'
import {
  normalizePath,
  resolveWithin,
  matchesScope,
  inRoot,
  NOTES_ROOT,
  documentationRefusal,
  normalizeConfig,
  hasProof,
  existingContent,
  DENY_HINT,
  SHELL_TOOLS,
  productManifest,
  manifestDiff,
  recordViolation,
} from './lib/policy.mjs'
import { conformanceFor, finalBytes, hasChainHeader, parseChainHeader } from './lib/chain.mjs'

export {
  DEFAULT_TEST_PATTERN,
  DEFAULT_REQUIRED,
  resolveWithin,
  matchesScope,
  NOTES_ROOT,
  DESIGN_MAP_PAGES,
  docsSurfaceAllows,
  registeredDocuments,
  documentationRefusal,
  normalizeConfig,
  isTestPath,
  hasProof,
  name,
  inject,
  SHELL_TOOLS,
  VIOLATION_FILE,
  RUNTIME_ROOTS,
  isRuntimePath,
  productManifest,
  manifestDiff,
  recordViolation,
  violationsFor,
} from './lib/policy.mjs'
export { conformanceFor, finalBytes, hasChainHeader, parseChainHeader } from './lib/chain.mjs'

// The plugin runs in two layouts: the installed profile resolves @cc/dsh-host-kit as a package,
// a checkout resolves the sibling directory. createRequire returns the ESM namespace
// synchronously, so the call sites and the four frozen functions are unchanged.
const hostKit = (() => {
  const load = createRequire(import.meta.url)
  for (const specifier of ['@cc/dsh-host-kit', '../host-kit/index.mjs']) {
    try {
      return load(specifier)
    } catch (error) {
      if (error?.code !== 'MODULE_NOT_FOUND' && error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
    }
  }
  throw new Error('@cc/dsh-host-kit is not installed next to this plugin')
})()
const { presetOf } = hostKit

export function apply(ctx, config = {}) {
  const policy = normalizeConfig(config)
  const pattern = new RegExp(policy.testPattern)
  // SHELL AUDIT (a DETECTOR, not a sandbox): a scoped role's shell can write the product, and the
  // write/edit guard never sees it. The manifest is taken before the call and compared after; a
  // difference is recorded, and the taskboard refuses to close the row it belongs to. Nothing here
  // prevents the write - a detector that claimed to be a sandbox would be a lie.
  const shellEnabled = config === null || typeof config !== 'object' || config.shellAudit !== false
  const manifests = new Map()
  // WHO LAST WROTE EACH PATH THROUGH write/edit, and when. A shell window sees every change on
  // disk, including another session's own guarded write; only the unexplained diff is the shell's.
  // Keyed by workspace and normalized path; an absent or unknown writer is never excluded.
  const lastWriters = new Map()
  const writerKey = (cwd, path) => cwd + '\0' + normalizePath(path)
  const sessionOf = (agent) => agent?.session?.header?.id ?? agent?.id ?? 'unknown'
  const rememberWriter = (cwd, path, sessionId) => {
    if (typeof cwd !== 'string' || cwd === '' || sessionId === 'unknown') return
    lastWriters.set(writerKey(cwd, path), { sessionId, at: Date.now() })
    if (lastWriters.size > 5000) lastWriters.delete(lastWriters.keys().next().value)
  }

  ctx.on('tools/pre-execute', async (exec, next) => {
    if (!shellEnabled || !SHELL_TOOLS.includes(exec?.name)) return next()
    const cwd = exec.agent?.session?.header?.cwd
    if (policy.roles[presetOf(exec.agent, ctx)] === undefined || typeof cwd !== 'string' || cwd === '') return next()
    const manifest = productManifest(cwd)
    if (manifest !== null) manifests.set(exec, { cwd, manifest, at: Date.now() })
    return next()
  })

  ctx.on('tools/post-execute', async (exec, result, next) => {
    const before = manifests.get(exec)
    if (before === undefined) return next()
    manifests.delete(exec)
    const after = productManifest(before.cwd)
    const changed = manifestDiff(before.manifest, after)
    if (changed.length === 0) return next()
    const sessionId = sessionOf(exec.agent)
    // ONLY THE UNEXPLAINED CHANGE IS THE SHELL'S. A file another session last wrote through
    // write/edit inside this window is that session's guarded write, not this shell's. A write by
    // THIS session, a writer from before the window, and an unknown writer stay in the diff.
    const unexplained = changed.filter((file) => {
      const writer = lastWriters.get(writerKey(before.cwd, file))
      if (writer === undefined || writer.sessionId === 'unknown' || sessionId === 'unknown') return true
      if (writer.sessionId === sessionId) return true
      return writer.at < before.at
    })
    if (unexplained.length === 0) return next()
    // THE RECORD KEEPS THE HASH THE COMMAND LEFT, not just the path: the audit window is the
    // command, not the author, so a file another process wrote in that window is recorded here
    // too. The close refuses only while the file still carries exactly this content; a file
    // reverted to HEAD stops matching and stops refusing (proof-guard-resolution AC-1).
    const hashes = {}
    for (const file of unexplained) {
      if (after !== null && typeof after[file] === 'string') hashes[file] = after[file]
    }
    recordViolation(before.cwd, { at: new Date().toISOString(), sessionId, preset: presetOf(exec.agent, ctx), tool: exec.name, files: unexplained, hashes })
    ctx.logger.warn('proof-guard: the ' + presetOf(exec.agent, ctx) + ' shell changed ' + unexplained.length + ' product file(s): ' + unexplained.slice(0, 5).join(', ') + ' (recorded, not blocked)')
    return next()
  })

  ctx.on('tools/pre-execute', async (exec, next) => {
    if (exec?.name !== 'write' && exec?.name !== 'edit') return next()
    const args = exec.arguments
    const path = args?.file_path ?? args?.path ?? args?.filePath
    if (typeof path !== 'string' || path === '') return next()
    const cwd = exec.agent?.session?.header?.cwd
    // The path is resolved THROUGH `..` and symlinks before it is compared with a scope: the raw
    // string is what an allow-list would otherwise match by prefix.
    const resolved = resolveWithin(cwd, path)
    const normalized = resolved.relative === '' ? normalizePath(path) : resolved.relative

    // THE DOCUMENTATION RULE RUNS BEFORE THE ROLE SCOPE (W6-T1): a preset that is not `docs` learns
    // that the path is a registered document, and the docs preset learns that product code or a
    // design-map page is outside its surface. notes/ is the one working area open to every preset.
    const preset = presetOf(exec.agent, ctx)
    if (inRoot(normalized, NOTES_ROOT)) return next()
    const docsRefusal = documentationRefusal(cwd, normalized, preset)
    if (docsRefusal !== null) {
      if (policy.mode === 'warn') {
        ctx.logger.warn(`proof-guard: ${normalized} is refused by the documentation ownership rule (warn mode; allowing)`)
      } else {
        ctx.logger.warn(`proof-guard: denied ${exec.name} to ${normalized} (documentation ownership)`)
        return { kind: 'deny', reason: docsRefusal }
      }
    }

    // THE ROLE SCOPE COMES FIRST: a scoped role that writes outside its allowed roots is refused
    // before the content is even read. A path outside the workspace is outside every scope.
    const scope = policy.roles[presetOf(exec.agent, ctx)]
    if (scope !== undefined) {
      // B2: A HARD LINK IS THE SAME FILE UNDER ANOTHER NAME. A path under an allowed root whose
      // inode already has another name (`docs/cases/link.mjs` linked to the product) is the product,
      // and writing through it edits what the scope forbids. One link is a file that exists once.
      let hardLinked = false
      if (resolved.inside && scope.allow.some((entry) => matchesScope(normalized, entry))) {
        try {
          if (statSync(resolved.absolute).nlink > 1) hardLinked = true
        } catch {
          // The file is about to be created: a new name cannot be a second link to an existing one.
        }
      }
      const allowed = resolved.inside && !hardLinked && scope.allow.some((entry) => matchesScope(normalized, entry))
      if (!allowed) {
        const where = !resolved.inside
          ? `"${normalizePath(path)}" (outside the workspace)`
          : hardLinked
            ? `"${normalized}" (a hard link: the file already has another name)`
            : `"${normalized}"`
        const reason = `WRITE_SCOPE: the ${presetOf(exec.agent, ctx)} role writes only cases, drivers and tests (${scope.allow.join(', ')}); ${where} is outside that scope. Report the defect and let the owning role change the product.`
        if (policy.mode === 'warn') {
          ctx.logger.warn(`proof-guard: ${normalized} is outside the role scope (warn mode; allowing)`)
        } else {
          ctx.logger.warn(`proof-guard: denied ${exec.name} to ${normalized} (outside the role write scope)`)
          return { kind: 'deny', reason }
        }
      }
    }

    // A WRITE THE GUARD ALLOWS IS REMEMBERED WITH ITS SESSION, whether or not the path is a test:
    // the shell audit later needs to know that another session, not the shell, changed this file.
    const allow = () => {
      rememberWriter(cwd, normalized, sessionOf(exec.agent))
      return next()
    }

    // THE MODULE HEADER RULE (G1-G3, first slice): a path selected by conformanceFor must leave a
    // header naming ACCEPTS and PROOF. Refuse only when the call's exact final bytes are visible;
    // a patch that cannot be applied to the text we see is a warning, never a refusal. The guard
    // returns before the tool runs, so a refused write leaves the file exactly as it was.
    if (conformanceFor([normalized]).some((rule) => rule.requires.includes('header'))) {
      const final = finalBytes(exec.name, args, existingContent(path, cwd))
      if (final === null) {
        ctx.logger.warn(`proof-guard: ${normalized} needs an ACCEPTS/PROOF header, but the ${exec.name} does not show the exact final bytes (warning only; allowing)`)
      } else if (!hasChainHeader(final)) {
        ctx.logger.warn(`proof-guard: ${normalized} would be written without the ACCEPTS/PROOF header`)
        const reason = `CHAIN_HEADER: "${normalized}" must declare ACCEPTS (the requirement it serves) and PROOF (the check that proves it) in its module header. The write was refused before the tool ran; the file is unchanged.`
        if (policy.mode !== 'warn') return { kind: 'deny', reason }
      }
    }

    if (!pattern.test(normalized)) return allow()
    if (policy.allowPaths.some((prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`))) return allow()

    const nextContent = exec.name === 'write' ? args?.content : args?.new_string
    const existing = existingContent(path, cwd)
    if (hasProof(typeof nextContent === 'string' ? nextContent : '', policy) || hasProof(existing, policy)) {
      return allow()
    }

    const reason = `${DENY_HINT}\nFile: ${path}`
    if (policy.mode === 'warn') {
      ctx.logger.warn(`proof-guard: ${path} has no PROOF header (warn mode; allowing)`)
      return allow()
    }
    ctx.logger.warn(`proof-guard: denied ${exec.name} to ${path} (no PROOF header)`)
    return { kind: 'deny', reason }
  })
}
